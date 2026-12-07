import { mkdtemp, readFile, rm, stat } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import type { Browser } from 'playwright-core'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { auditPage, launchBrowser } from '../../dist/index.js'

const fixture = (name: string) => pathToFileURL(join(import.meta.dirname, '..', 'fixtures', name)).href
const rules = (findings: { rule: string }[]) => [...new Set(findings.map((f) => f.rule))].sort()

let browser: Browser

beforeAll(async () => {
  browser = await launchBrowser()
})

afterAll(async () => {
  await browser?.close()
})

describe('audit', () => {
  it('finds every planted problem on an RTL page', async () => {
    const report = await auditPage(browser, fixture('bad.html'), { forceRtl: true })
    expect(report.direction).toBe('rtl')
    expect(rules(report.findings)).toEqual(
      [
        'arabic-italic',
        'arabic-letter-spacing',
        'font-fallback',
        'ltr-input',
        'physical-direction',
        'tight-line-height',
        'unisolated-ltr',
        'unmirrored-icon',
      ].sort(),
    )
    const snippets = report.findings.filter((f) => f.rule === 'unisolated-ltr').map((f) => f.snippet)
    expect(snippets).toEqual(expect.arrayContaining(['+962 79 123 4567', '256 GB']))
  })

  it('reports a missing dir and lang, and sideways overflow, on an unforced page', async () => {
    const report = await auditPage(browser, fixture('bad.html'))
    expect(report.direction).toBe('ltr')
    const found = rules(report.findings)
    expect(found).toContain('missing-dir')
    expect(found).toContain('missing-lang')
    expect(found).toContain('horizontal-overflow')
  })

  it('suggests Tailwind replacements', async () => {
    const report = await auditPage(browser, fixture('tailwind.html'))
    const fixes = report.findings.filter((f) => f.rule === 'physical-direction').map((f) => f.fix).join('\n')
    expect(fixes).toContain('ml-4 → ms-4')
    expect(fixes).toContain('text-left → text-start')
  })

  it('respects data-rtl-ignore and --ignore', async () => {
    const report = await auditPage(browser, fixture('bad.html'), { forceRtl: true, ignore: ['.card', 'h1'] })
    expect(report.findings.some((f) => f.selector.includes('card'))).toBe(false)
    expect(report.findings.some((f) => f.snippet.includes('تجاهل'))).toBe(false)
    expect(report.findings.some((f) => f.selector.includes('h1'))).toBe(false)
  })

  it('reports nothing on a correct RTL page', async () => {
    const report = await auditPage(browser, fixture('good.html'))
    expect(report.findings).toEqual([])
  })

  it('limits findings per rule', async () => {
    const report = await auditPage(browser, fixture('bad.html'), { forceRtl: true, maxPerRule: 1 })
    expect(report.findings.filter((f) => f.rule === 'physical-direction')).toHaveLength(1)
    expect(report.truncated['physical-direction']).toBeGreaterThan(0)
  })

  it('saves a full-page PNG screenshot when screenshotDir is set', async () => {
    const { readdir } = await import('node:fs/promises')
    const dir = await mkdtemp(join(tmpdir(), 'rtl-ready-shots-'))
    try {
      await auditPage(browser, fixture('bad.html'), { forceRtl: true, screenshotDir: dir })
      const files = await readdir(dir)
      expect(files).toHaveLength(1)
      expect(files[0]).toMatch(/\.png$/)
      const bytes = await readFile(join(dir, files[0]!))
      expect(bytes.subarray(0, 4).toString('binary')).toBe('\x89PNG')
    } finally {
      await rm(dir, { recursive: true, force: true })
    }
  })
})

describe('init', () => {
  it('writes the Claude skill, AGENTS.md and Cursor rule', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'rtl-ready-'))
    try {
      const { execFileSync } = await import('node:child_process')
      const cli = join(import.meta.dirname, '..', '..', 'dist', 'cli.js')
      execFileSync(process.execPath, [cli, 'init', '--claude', '--agents', '--cursor'], { cwd: dir })
      await stat(join(dir, '.claude', 'skills', 'rtl-ready', 'SKILL.md'))
      await stat(join(dir, '.claude', 'skills', 'rtl-ready', 'references', 'text-and-bidi.md'))
      const agents = await readFile(join(dir, 'AGENTS.md'), 'utf8')
      expect(agents).toContain('<!-- rtl-ready:start -->')
      expect(agents).not.toContain('name: rtl-ready')
      const cursor = await readFile(join(dir, '.cursor', 'rules', 'rtl-ready.mdc'), 'utf8')
      expect(cursor.startsWith('---\ndescription:')).toBe(true)
      // Running again replaces the AGENTS.md block instead of adding a second one.
      execFileSync(process.execPath, [cli, 'init', '--agents'], { cwd: dir })
      const again = await readFile(join(dir, 'AGENTS.md'), 'utf8')
      expect(again.match(/rtl-ready:start/g)).toHaveLength(1)
    } finally {
      await rm(dir, { recursive: true, force: true })
    }
  })
})
