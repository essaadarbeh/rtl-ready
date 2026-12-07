import { mkdir, readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium, type Browser, type Page } from 'playwright-core'
import { isGenericFamily, parseFontFamily } from '../shared/text.js'
import type { AuditReport, Finding, PageAuditOptions, PageAuditResult, RuleId } from '../shared/types.js'

export interface AuditOptions {
  forceRtl?: boolean
  ignore?: string[]
  viewport?: { width: number; height: number }
  /** Extra time to wait after the page loads, in milliseconds. */
  wait?: number
  /** Navigation timeout in milliseconds. */
  timeout?: number
  /** Most findings to keep per rule. */
  maxPerRule?: number
  /** Directory to write full-page PNG screenshots into, named from the URL path. */
  screenshotDir?: string
}

/** Derive a safe PNG filename from a page URL path. */
export function screenshotFilename(pageUrl: string): string {
  const { pathname } = new URL(pageUrl)
  const slug = pathname.replace(/^\/+|\/+$/g, '').replace(/[^a-zA-Z0-9._-]+/g, '-')
  return `${slug || 'index'}.png`
}

export const DEFAULT_VIEWPORT = { width: 1280, height: 800 }

let pageScript: string | undefined

async function loadPageScript(): Promise<string> {
  if (!pageScript) {
    pageScript = await readFile(fileURLToPath(new URL('./page.global.js', import.meta.url)), 'utf8')
  }
  return pageScript
}

export class BrowserNotFoundError extends Error {
  constructor(details: string[]) {
    super(
      [
        'Could not start a Chromium browser.',
        'Install Google Chrome or Microsoft Edge, or run: npx playwright install chromium',
        'You can also point RTL_READY_CHROME at a Chrome or Chromium executable.',
        '',
        ...details.map((d) => `  - ${d}`),
      ].join('\n'),
    )
    this.name = 'BrowserNotFoundError'
  }
}

/** Start a headless Chromium: RTL_READY_CHROME, then Playwright's own, then Chrome, then Edge. */
export async function launchBrowser(): Promise<Browser> {
  const attempts: Array<[string, () => Promise<Browser>]> = []
  const custom = process.env.RTL_READY_CHROME
  if (custom) attempts.push([`RTL_READY_CHROME (${custom})`, () => chromium.launch({ executablePath: custom })])
  attempts.push(['Playwright Chromium', () => chromium.launch()])
  attempts.push(['Google Chrome', () => chromium.launch({ channel: 'chrome' })])
  attempts.push(['Microsoft Edge', () => chromium.launch({ channel: 'msedge' })])
  const errors: string[] = []
  for (const [name, launch] of attempts) {
    try {
      return await launch()
    } catch (error) {
      errors.push(`${name}: ${String((error as Error).message).split('\n')[0]}`)
    }
  }
  throw new BrowserNotFoundError(errors)
}

interface PlatformFont {
  familyName: string
  isCustomFont: boolean
  glyphCount: number
}

/** Check which font actually renders each Arabic text probe, using Chrome DevTools Protocol. */
async function checkFonts(page: Page, result: PageAuditResult): Promise<Finding[]> {
  if (result.fontProbes.length === 0) return []
  const findings: Finding[] = []
  const cdp = await page.context().newCDPSession(page)
  try {
    await cdp.send('DOM.enable')
    await cdp.send('CSS.enable')
    const { root } = await cdp.send('DOM.getDocument', { depth: 0 })
    const { nodeIds } = await cdp.send('DOM.querySelectorAll', {
      nodeId: root.nodeId,
      selector: '[data-rtl-ready-probe]',
    })
    for (const nodeId of nodeIds) {
      const { attributes } = await cdp.send('DOM.getAttributes', { nodeId })
      const at = attributes.indexOf('data-rtl-ready-probe')
      const probe = result.fontProbes.find((p) => p.id === attributes[at + 1])
      if (!probe) continue
      const { fonts } = (await cdp.send('CSS.getPlatformFontsForNode', { nodeId })) as { fonts: PlatformFont[] }
      if (!fonts.length) continue
      const main = fonts.reduce((a, b) => (b.glyphCount > a.glyphCount ? b : a))
      if (main.isCustomFont) continue
      const declared = parseFontFamily(probe.fontFamily)
      const first = declared[0]
      if (!first || isGenericFamily(first) || first === main.familyName.toLowerCase()) continue
      findings.push({
        rule: 'font-fallback',
        severity: 'warning',
        selector: probe.selector,
        snippet: probe.snippet,
        message: `Arabic text renders in "${main.familyName}", a system fallback, not your font "${declared[0]}". It will look different on every device.`,
        fix: 'Add an Arabic web font to the stack, e.g. IBM Plex Sans Arabic, Noto Sans Arabic, Tajawal or Cairo (next/font: subsets: ["arabic"]).',
      })
    }
  } catch {
    // The font check is best-effort; CDP can fail on unusual pages.
  } finally {
    await cdp.detach().catch(() => {})
  }
  return findings
}

const RULE_ORDER: RuleId[] = [
  'missing-dir',
  'horizontal-overflow',
  'unisolated-ltr',
  'arabic-letter-spacing',
  'physical-direction',
  'unmirrored-icon',
  'ltr-input',
  'font-fallback',
  'tight-line-height',
  'arabic-italic',
  'missing-lang',
]

function limit(findings: Finding[], maxPerRule: number): { kept: Finding[]; truncated: AuditReport['truncated'] } {
  const counts = new Map<RuleId, number>()
  const truncated: AuditReport['truncated'] = {}
  const sorted = [...findings].sort(
    (a, b) =>
      (a.severity === b.severity ? 0 : a.severity === 'error' ? -1 : 1) ||
      RULE_ORDER.indexOf(a.rule) - RULE_ORDER.indexOf(b.rule),
  )
  const kept: Finding[] = []
  for (const f of sorted) {
    const n = (counts.get(f.rule) ?? 0) + 1
    counts.set(f.rule, n)
    if (n <= maxPerRule) kept.push(f)
    else truncated[f.rule] = (truncated[f.rule] ?? 0) + 1
  }
  return { kept, truncated }
}

/** Audit one URL in an already-open browser. */
export async function auditPage(browser: Browser, url: string, options: AuditOptions = {}): Promise<AuditReport> {
  const viewport = options.viewport ?? DEFAULT_VIEWPORT
  const context = await browser.newContext({ viewport, reducedMotion: 'reduce' })
  const page = await context.newPage()
  try {
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: options.timeout ?? 30000 })
    // Busy pages (ads, trackers) may never finish loading; give them a bounded wait.
    await page.waitForLoadState('load', { timeout: 10000 }).catch(() => {})
    await page.waitForLoadState('networkidle', { timeout: 3000 }).catch(() => {})
    await page.evaluate(() => document.fonts?.ready).catch(() => {})
    if (options.wait) await page.waitForTimeout(options.wait)

    await page.addScriptTag({ content: await loadPageScript() })
    const pageOptions: PageAuditOptions = { forceRtl: options.forceRtl ?? false, ignore: options.ignore ?? [] }
    const result = await page.evaluate(
      (opts) =>
        (window as unknown as { __rtlReady: { audit: (o: PageAuditOptions) => Promise<PageAuditResult> } }).__rtlReady.audit(opts),
      pageOptions,
    )
    const fontFindings = await checkFonts(page, result)
    if (options.screenshotDir) {
      await mkdir(options.screenshotDir, { recursive: true })
      await page.screenshot({ path: join(options.screenshotDir, screenshotFilename(page.url())), fullPage: true })
    }
    const allFindings = [...result.findings, ...fontFindings]
    const errors = allFindings.filter((f) => f.severity === 'error').length
    const { kept, truncated } = limit(allFindings, options.maxPerRule ?? 10)
    return {
      url: page.url(),
      viewport,
      direction: result.direction,
      lang: result.lang,
      rtlShare: result.rtlShare,
      forcedRtl: options.forceRtl ?? false,
      elementsChecked: result.elementsChecked,
      findings: kept,
      totals: { errors, warnings: allFindings.length - errors },
      truncated,
    }
  } finally {
    await context.close()
  }
}

/** Audit one or more URLs, starting and closing a browser. */
export async function audit(urls: string | string[], options: AuditOptions = {}): Promise<AuditReport[]> {
  const list = Array.isArray(urls) ? urls : [urls]
  const browser = await launchBrowser()
  try {
    const reports: AuditReport[] = []
    for (const url of list) reports.push(await auditPage(browser, url, options))
    return reports
  } finally {
    await browser.close()
  }
}
