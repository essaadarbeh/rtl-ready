// Runs inside the audited page. Bundled to dist/page.global.js and injected by the CLI.
import { isSpaceX, suggestLogicalClasses } from '../shared/tailwind.js'
import {
  ARABIC_CHARS,
  isDirectionalIconName,
  RTL_CHARS,
  rtlShare,
  UNISOLATED_MESSAGES,
  unisolatedReason,
} from '../shared/text.js'
import type { Finding, FontProbe, PageAuditOptions, PageAuditResult } from '../shared/types.js'

const MAX_ELEMENTS = 8000
const SKIP_TAGS = new Set([
  'SCRIPT', 'STYLE', 'NOSCRIPT', 'TEMPLATE', 'HEAD', 'META', 'LINK', 'TITLE', 'BR', 'WBR', 'IFRAME', 'OBJECT',
])
const CODE_SELECTOR = 'code, pre, kbd, samp, var, textarea, [contenteditable="true"]'
const SIMPLE_IDENT = /^[A-Za-z_][\w-]*$/
const PROBE_ATTR = 'data-rtl-ready-probe'

function classList(el: Element): string[] {
  return (el.getAttribute('class') || '').split(/\s+/).filter(Boolean)
}

function selectorFor(el: Element): string {
  const parts: string[] = []
  let current: Element | null = el
  while (current && current !== document.documentElement && parts.length < 4) {
    if (current.id && SIMPLE_IDENT.test(current.id)) {
      parts.unshift(`#${current.id}`)
      break
    }
    let part = current.tagName.toLowerCase()
    const classes = classList(current).filter((c) => SIMPLE_IDENT.test(c)).slice(0, 2)
    if (classes.length) part += '.' + classes.join('.')
    const parent: Element | null = current.parentElement
    if (parent) {
      const tag = current.tagName
      const siblings = Array.from(parent.children).filter((c) => c.tagName === tag)
      if (siblings.length > 1) part += `:nth-of-type(${siblings.indexOf(current) + 1})`
    }
    parts.unshift(part)
    current = parent
  }
  return parts.join(' > ')
}

function snippetFor(el: Element): string {
  // innerText skips <script> and hidden text; SVG elements only have textContent.
  const text = ((el as HTMLElement).innerText ?? el.textContent ?? '').replace(/\s+/g, ' ').trim()
  if (text) return text.length > 60 ? text.slice(0, 57) + '…' : text
  const cls = classList(el).slice(0, 4).join(' ')
  return `<${el.tagName.toLowerCase()}${cls ? ` class="${cls}"` : ''}>`
}

function directText(el: Element): string {
  let text = ''
  for (const node of Array.from(el.childNodes)) if (node.nodeType === Node.TEXT_NODE) text += node.nodeValue
  return text.trim()
}

function isVisible(el: Element, style: CSSStyleDeclaration): boolean {
  if (style.display === 'none' || style.visibility === 'hidden' || style.visibility === 'collapse') return false
  return el.getClientRects().length > 0
}

function classFix(el: Element, filter?: (from: string) => boolean): string | undefined {
  const classes = classList(el)
  const suggestions = suggestLogicalClasses(classes).filter((s) => !filter || filter(s.from))
  const parts = suggestions.map((s) => `${s.from} → ${s.to}`)
  if (classes.some(isSpaceX)) parts.push('space-x-* → gap-x-* (or Tailwind 4, where space-x is logical)')
  return parts.length ? `Tailwind: ${parts.join(', ')}` : undefined
}

interface Snapshot {
  direction: string
  ml: string
  mr: string
  pl: string
  pr: string
  bl: string
  br: string
  tl: string
  tr: string
  bbl: string
  bbr: string
  left: string
  right: string
  position: string
  float: string
  textAlign: string
  transform: string
  width: string
}

function snapshot(style: CSSStyleDeclaration): Snapshot {
  return {
    direction: style.direction,
    ml: style.marginLeft,
    mr: style.marginRight,
    pl: style.paddingLeft,
    pr: style.paddingRight,
    bl: style.borderLeftStyle === 'none' ? '0px' : style.borderLeftWidth,
    br: style.borderRightStyle === 'none' ? '0px' : style.borderRightWidth,
    tl: style.borderTopLeftRadius,
    tr: style.borderTopRightRadius,
    bbl: style.borderBottomLeftRadius,
    bbr: style.borderBottomRightRadius,
    left: style.left,
    right: style.right,
    position: style.position,
    float: style.cssFloat,
    textAlign: style.textAlign,
    transform: style.transform,
    width: style.width,
  }
}

/** A pair of physical values that differ and did not swap when the direction flipped. */
function stuck(a1: string, b1: string, a2: string, b2: string): boolean {
  return a1 !== b1 && a1 === a2 && b1 === b2
}

function px(value: string): number {
  const n = parseFloat(value)
  return Number.isFinite(n) ? n : 0
}

/** Physical properties that keep the element pinned to one side when the direction flips. */
function physicalProblems(el: Element, s1: Snapshot, s2: Snapshot, parentAlign: string | null): string[] {
  const problems: string[] = []
  if (stuck(s1.ml, s1.mr, s2.ml, s2.mr) && Math.abs(px(s1.ml) - px(s1.mr)) > 0.5) {
    problems.push(`margin-left ${s1.ml} / margin-right ${s1.mr}`)
  }
  if (stuck(s1.pl, s1.pr, s2.pl, s2.pr) && Math.abs(px(s1.pl) - px(s1.pr)) > 0.5) {
    problems.push(`padding-left ${s1.pl} / padding-right ${s1.pr}`)
  }
  if (stuck(s1.bl, s1.br, s2.bl, s2.br) && Math.abs(px(s1.bl) - px(s1.br)) > 0.5) {
    problems.push(`border-left ${s1.bl} / border-right ${s1.br}`)
  }
  if (stuck(s1.tl, s1.tr, s2.tl, s2.tr) || stuck(s1.bbl, s1.bbr, s2.bbl, s2.bbr)) {
    problems.push('border radius on one side only')
  }
  if (
    s1.position !== 'static' &&
    s1.position !== 'sticky' &&
    stuck(s1.left, s1.right, s2.left, s2.right) &&
    // A centered element (left-1/2 -translate-x-1/2) looks the same in both directions.
    Math.abs(px(s1.left) - px(s1.right)) > px(s1.width) + 1
  ) {
    // Browsers report both sides for positioned elements, so show both.
    problems.push(`left/right positioning (computed left ${s1.left}, right ${s1.right})`)
  }
  if ((s1.float === 'left' || s1.float === 'right') && s1.float === s2.float) problems.push(`float: ${s1.float}`)
  if (
    (s1.textAlign === 'left' || s1.textAlign === 'right') &&
    s1.textAlign === s2.textAlign &&
    s1.textAlign !== parentAlign &&
    (el.textContent || '').trim()
  ) {
    problems.push(`text-align: ${s1.textAlign}`)
  }
  return problems
}

function iconName(el: Element): string {
  const parts = [
    el.getAttribute('class'),
    el.getAttribute('aria-label'),
    el.getAttribute('data-icon'),
    el.getAttribute('data-lucide'),
    el.getAttribute('name'),
    el.getAttribute('alt'),
  ]
  const src = el.getAttribute('src')
  if (src) parts.push(src.split(/[?#]/)[0]!.split('/').pop() || '')
  const use = el.querySelector('use')
  if (use) parts.push(use.getAttribute('href') || use.getAttribute('xlink:href'))
  return parts.filter(Boolean).join(' ')
}

function isMirrored(transform: string): boolean {
  if (!transform || transform === 'none') return false
  const m = transform.match(/^matrix\(([^)]+)\)$/)
  if (m) {
    const [a, b, c, d] = m[1]!.split(',').map(Number) as [number, number, number, number]
    return a * d - b * c < 0 || (a < 0 && d < 0)
  }
  return /matrix3d/.test(transform) && transform.includes('-1')
}

export async function audit(options: PageAuditOptions): Promise<PageAuditResult> {
  const findings: Finding[] = []
  const html = document.documentElement
  const body = document.body

  const isIgnored = (el: Element): boolean => {
    if (el.closest('[data-rtl-ignore]')) return true
    for (const sel of options.ignore) {
      try {
        if (el.closest(sel)) return true
      } catch {
        // An invalid selector is reported by the CLI; ignore it here.
      }
    }
    return false
  }

  // The element whose dir attribute sets the page direction.
  const root: HTMLElement = html.hasAttribute('dir') || !body.hasAttribute('dir') ? html : body

  if (options.forceRtl) {
    root.setAttribute('dir', 'rtl')
    if (!html.getAttribute('lang')) html.setAttribute('lang', 'ar')
  }

  const pageDirection = getComputedStyle(body).direction === 'rtl' ? 'rtl' : 'ltr'
  const lang = html.getAttribute('lang')
  const share = rtlShare((body.innerText || '').slice(0, 30000))
  const mostlyRtl = share.share > 0.5 && share.rtl >= 20
  // With --force-rtl on an English page, English sentences will be translated later;
  // only report LTR values that stay LTR after translation (phone numbers, handles).
  const untranslated = options.forceRtl && share.share < 0.1

  // --- Page-level: dir and lang -------------------------------------------
  if (mostlyRtl && pageDirection !== 'rtl') {
    findings.push({
      rule: 'missing-dir',
      severity: 'error',
      selector: 'html',
      snippet: '<html>',
      message: `Most of the text is in an RTL script (${Math.round(share.share * 100)}%), but the page direction is LTR.`,
      fix: 'Add dir="rtl" to <html> (in Next.js, in the root layout, from the active locale).',
    })
  }
  if ((mostlyRtl || pageDirection === 'rtl') && !lang) {
    findings.push({
      rule: 'missing-lang',
      severity: 'warning',
      selector: 'html',
      snippet: '<html>',
      message: 'The page has no lang attribute, so screen readers, fonts and line breaking guess the language.',
      fix: 'Add lang="ar" (or he, fa, ur) to <html>.',
    })
  } else if (pageDirection === 'rtl' && lang && /^en\b/i.test(lang) && mostlyRtl) {
    findings.push({
      rule: 'missing-lang',
      severity: 'warning',
      selector: 'html',
      snippet: `<html lang="${lang}">`,
      message: `The page is RTL and mostly in an RTL script, but lang is "${lang}".`,
      fix: 'Set lang to the content language, for example lang="ar".',
    })
  }

  // --- Collect elements ----------------------------------------------------
  const elements: Element[] = []
  const styles: CSSStyleDeclaration[] = []
  const all = body.getElementsByTagName('*')
  for (let i = 0; i < all.length && elements.length < MAX_ELEMENTS; i++) {
    const el = all[i]!
    if (SKIP_TAGS.has(el.tagName)) continue
    if (el instanceof SVGElement && el.tagName.toLowerCase() !== 'svg') continue
    const style = getComputedStyle(el)
    if (!isVisible(el, style)) continue
    if (isIgnored(el)) continue
    elements.push(el)
    styles.push(style)
  }

  // --- Flip test: which elements keep physical values when direction flips --
  const freeze = document.createElement('style')
  freeze.textContent = '*,*::before,*::after{transition:none!important;animation:none!important}'
  document.head.appendChild(freeze)

  const before = elements.map((_, i) => snapshot(styles[i]!))
  const originalDir = root.getAttribute('dir')
  root.setAttribute('dir', pageDirection === 'rtl' ? 'ltr' : 'rtl')
  const after = elements.map((el) => snapshot(getComputedStyle(el)))
  if (originalDir === null) root.removeAttribute('dir')
  else root.setAttribute('dir', originalDir)
  if (options.forceRtl) root.setAttribute('dir', 'rtl')
  freeze.remove()

  const indexOf = new Map<Element, number>()
  elements.forEach((el, i) => indexOf.set(el, i))

  for (let i = 0; i < elements.length; i++) {
    const el = elements[i]!
    const s1 = before[i]!
    const s2 = after[i]!
    // Elements whose direction is fixed (dir="ltr" islands, direction: ltr) are deliberate.
    if (s1.direction === s2.direction) continue
    const island = el.closest('[dir]')
    if (island && island !== root && island !== el) continue
    if (el.hasAttribute('dir')) continue

    const parent = el.parentElement
    const parentIndex = parent ? indexOf.get(parent) : undefined
    const parentAlign = parentIndex !== undefined ? before[parentIndex]!.textAlign : parent ? getComputedStyle(parent).textAlign : null
    const problems = physicalProblems(el, s1, s2, parentAlign)
    if (problems.length) {
      findings.push({
        rule: 'physical-direction',
        severity: 'warning',
        selector: selectorFor(el),
        snippet: snippetFor(el),
        message: `Stays on the same side when the direction flips: ${problems.join('; ')}.`,
        fix:
          classFix(el) ??
          'Use logical properties: margin-inline-start/end, padding-inline-start/end, inset-inline-start/end, border-start-*-radius, text-align: start/end, float: inline-start/end.',
      })
    }

    // Directional icons that do not mirror.
    const tag = el.tagName.toLowerCase()
    const iconLike =
      tag === 'svg' || tag === 'img' || tag === 'i' || el.hasAttribute('data-icon') || el.hasAttribute('data-lucide') ||
      /(^|[\s_-])(icon|lucide|fa|bi|ri|mdi|material-icons|material-symbols)([\s_-]|$)/i.test(el.getAttribute('class') || '')
    if (iconLike) {
      const name = iconName(el)
      if (isDirectionalIconName(name)) {
        let flips = isMirrored(s1.transform) !== isMirrored(s2.transform)
        // The flip is often on a wrapper (a button or link around the icon).
        let ancestor = el.parentElement
        for (let up = 0; up < 2 && ancestor && !flips; up++, ancestor = ancestor.parentElement) {
          const ai = indexOf.get(ancestor)
          if (ai !== undefined && isMirrored(before[ai]!.transform) !== isMirrored(after[ai]!.transform)) flips = true
        }
        if (!flips) {
          findings.push({
            rule: 'unmirrored-icon',
            severity: 'warning',
            selector: selectorFor(el),
            snippet: name.replace(/\s+/g, ' ').slice(0, 60),
            message: 'A directional icon (arrow, chevron, back/next) points the same way in both directions.',
            fix: 'Mirror it in RTL: Tailwind rtl:-scale-x-100, or CSS [dir="rtl"] .icon { transform: scaleX(-1) }. Skip this if your code already swaps the icon per locale.',
          })
        }
      }
    }
  }

  // --- Text checks ---------------------------------------------------------
  const fontProbes: FontProbe[] = []
  const probedFamilies = new Set<string>()
  const seenText = new Set<string>()

  const isIsolated = (start: Element): boolean => {
    for (let el: Element | null = start; el && el !== body; el = el.parentElement) {
      if (el.tagName === 'BDI') return true
      const dir = el.getAttribute('dir')
      if (dir === 'ltr' || dir === 'auto') return true
      const style = getComputedStyle(el)
      if (style.direction === 'ltr') return true
      if (!style.display.startsWith('inline')) {
        // Browsers give block elements unicode-bidi: isolate by default, which does not
        // help text inside them. Only plaintext (direction from content) does.
        return style.unicodeBidi === 'plaintext'
      }
      if (/isolate|plaintext|bidi-override/.test(style.unicodeBidi)) return true
    }
    return false
  }

  for (let i = 0; i < elements.length; i++) {
    const el = elements[i]!
    const style = styles[i]!
    if (el.closest(CODE_SELECTOR)) continue
    const text = directText(el)
    if (!text) continue

    // Unisolated LTR runs inside RTL.
    if (style.direction === 'rtl') {
      for (const node of Array.from(el.childNodes)) {
        if (node.nodeType !== Node.TEXT_NODE) continue
        const value = (node.nodeValue || '').trim()
        const reason = unisolatedReason(value)
        if (!reason || isIsolated(el)) continue
        if (untranslated && (reason === 'trailing-punctuation' || reason === 'latin-and-digits')) continue
        const key = `${reason}|${value}`
        if (seenText.has(key)) continue
        seenText.add(key)
        findings.push({
          rule: 'unisolated-ltr',
          severity: reason === 'trailing-punctuation' || reason === 'latin-and-digits' ? 'warning' : 'error',
          selector: selectorFor(el),
          snippet: value.length > 60 ? value.slice(0, 57) + '…' : value,
          message: UNISOLATED_MESSAGES[reason],
          fix: 'Wrap the value in <bdi> or <span dir="ltr">, or give the element dir="ltr" / unicode-bidi: isolate.',
        })
      }
    }

    if (!ARABIC_CHARS.test(text)) continue

    const spacing = style.letterSpacing
    const fontSize = px(style.fontSize)
    // Below about 0.025em the effect is invisible. Chrome keeps joined Arabic letters
    // together anyway; other engines may not, so the result depends on the browser.
    if (spacing !== 'normal' && fontSize > 0 && Math.abs(px(spacing)) / fontSize >= 0.025) {
      findings.push({
        rule: 'arabic-letter-spacing',
        severity: 'warning',
        selector: selectorFor(el),
        snippet: snippetFor(el),
        message: `letter-spacing ${spacing} on Arabic text. Chrome keeps the joined letters together, but other browsers may spread them and break the joins, so the text looks different per browser.`,
        fix: 'Use letter-spacing: normal for Arabic text. Tailwind: rtl:tracking-normal, or drop tracking-* for Arabic.',
      })
    }

    if (style.fontStyle === 'italic' || style.fontStyle.startsWith('oblique')) {
      findings.push({
        rule: 'arabic-italic',
        severity: 'warning',
        selector: selectorFor(el),
        snippet: snippetFor(el),
        message: 'Arabic has no italic; the browser slants the letters artificially.',
        fix: 'Use font-style: normal for Arabic and show emphasis with weight or color (em:lang(ar) { font-style: normal }).',
      })
    }

    const lineHeight = px(style.lineHeight)
    const rect = el.getBoundingClientRect()
    // Tight line-height only hurts when lines stack (multi-line text) or the box clips.
    const multiLine = rect.height > lineHeight * 1.5
    const clips = /hidden|clip/.test(style.overflow + style.overflowY)
    const tiny = rect.width <= 1 || rect.height <= 1
    if (style.lineHeight !== 'normal' && fontSize > 0 && !tiny && (multiLine || clips) && lineHeight / fontSize < 1.2) {
      findings.push({
        rule: 'tight-line-height',
        severity: 'warning',
        selector: selectorFor(el),
        snippet: snippetFor(el),
        message: `line-height is ${(lineHeight / fontSize).toFixed(2)}× the font size; Arabic letters and harakat clip or collide below about 1.2.`,
        fix: 'Use at least 1.3 for Arabic headings and 1.6 for body text. Tailwind: rtl:leading-snug or leading-relaxed.',
      })
    }

    const family = style.fontFamily
    if (!probedFamilies.has(family) && fontProbes.length < 20) {
      probedFamilies.add(family)
      const id = String(fontProbes.length)
      el.setAttribute(PROBE_ATTR, id)
      fontProbes.push({ id, fontFamily: family, selector: selectorFor(el), snippet: snippetFor(el) })
    }
  }

  // --- Inputs that hold LTR values -----------------------------------------
  for (const input of Array.from(document.querySelectorAll<HTMLInputElement>('input, textarea'))) {
    if (isIgnored(input) || input.hasAttribute('dir')) continue
    const style = getComputedStyle(input)
    if (style.direction !== 'rtl' || !isVisible(input, style)) continue
    const hint = [input.type, input.inputMode, input.autocomplete, input.name, input.id].join(' ').toLowerCase()
    if (/\b(email|tel|url)\b|phone|mobile|website/.test(hint)) {
      findings.push({
        rule: 'ltr-input',
        severity: 'warning',
        selector: selectorFor(input),
        snippet: `<input type="${input.type}"${input.name ? ` name="${input.name}"` : ''}>`,
        message: 'Emails, phone numbers and URLs are typed and shown out of order in an RTL field.',
        fix: 'Add dir="ltr" to the input (keep the label RTL). Add text-align: right if it should still line up with RTL fields.',
      })
    }
  }

  // --- Horizontal overflow -------------------------------------------------
  const viewportWidth = html.clientWidth
  if (html.scrollWidth > viewportWidth + 1) {
    let reported = 0
    for (let i = 0; i < elements.length && reported < 5; i++) {
      const el = elements[i]!
      const style = styles[i]!
      if (style.position === 'fixed') continue
      const rect = el.getBoundingClientRect()
      if (rect.width === 0 || (rect.left >= -1 && rect.right <= viewportWidth + 1)) continue
      const parent = el.parentElement
      if (parent && parent !== body) {
        const pr = parent.getBoundingClientRect()
        if (pr.left < -1 || pr.right > viewportWidth + 1) continue
      }
      let clipped = false
      for (let a = el.parentElement; a && a !== body; a = a.parentElement) {
        if (/hidden|clip|auto|scroll/.test(getComputedStyle(a).overflowX)) {
          clipped = true
          break
        }
      }
      if (clipped) continue
      reported++
      const side = rect.left < -1 ? 'left' : 'right'
      findings.push({
        rule: 'horizontal-overflow',
        severity: 'error',
        selector: selectorFor(el),
        snippet: snippetFor(el),
        message: `Sticks out ${Math.round(side === 'left' ? -rect.left : rect.right - viewportWidth)}px past the ${side} edge, so the page scrolls sideways.`,
        fix:
          'Off-screen menus and slides often use left/translateX values that point the wrong way in RTL. Use inset-inline-start, or flip the translate in RTL; or clip the container with overflow-x: clip.',
      })
    }
    if (reported === 0) {
      findings.push({
        rule: 'horizontal-overflow',
        severity: 'error',
        selector: 'html',
        snippet: '<html>',
        message: `The page is ${html.scrollWidth - viewportWidth}px wider than the window, so it scrolls sideways.`,
        fix: 'Look for elements positioned or translated past the edge, especially off-canvas menus.',
      })
    }
  }

  return {
    direction: pageDirection,
    lang,
    rtlShare: Math.round(share.share * 1000) / 1000,
    findings,
    fontProbes,
    elementsChecked: elements.length,
  }
}

/** Remove the probe attributes added for the font check. */
export function cleanup(): void {
  for (const el of Array.from(document.querySelectorAll(`[${PROBE_ATTR}]`))) el.removeAttribute(PROBE_ATTR)
}

export const PROBE_ATTRIBUTE = PROBE_ATTR
