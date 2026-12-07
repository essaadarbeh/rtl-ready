export type Severity = 'error' | 'warning'

export type RuleId =
  | 'missing-dir'
  | 'missing-lang'
  | 'physical-direction'
  | 'unmirrored-icon'
  | 'unisolated-ltr'
  | 'ltr-input'
  | 'arabic-letter-spacing'
  | 'arabic-italic'
  | 'tight-line-height'
  | 'font-fallback'
  | 'horizontal-overflow'

export interface Finding {
  rule: RuleId
  severity: Severity
  /** A CSS selector that points at the element. */
  selector: string
  /** A short piece of the element's text, or its tag when it has none. */
  snippet: string
  /** What is wrong, in one sentence. */
  message: string
  /** How to fix it. */
  fix?: string
}

export interface PageAuditOptions {
  /** Set dir="rtl" (and lang="ar" if missing) before auditing, to preview an LTR site in RTL. */
  forceRtl: boolean
  /** Elements matching any of these selectors, and their descendants, are skipped. */
  ignore: string[]
}

/** An element with Arabic text whose rendered font the Node side checks over CDP. */
export interface FontProbe {
  id: string
  fontFamily: string
  selector: string
  snippet: string
}

export interface PageAuditResult {
  direction: 'rtl' | 'ltr'
  lang: string | null
  /** Share of letters on the page that are in an RTL script, 0 to 1. */
  rtlShare: number
  findings: Finding[]
  fontProbes: FontProbe[]
  elementsChecked: number
}

export interface AuditReport {
  url: string
  viewport: { width: number; height: number }
  direction: 'rtl' | 'ltr'
  lang: string | null
  rtlShare: number
  forcedRtl: boolean
  elementsChecked: number
  findings: Finding[]
  /** All findings before the per-rule limit. */
  totals: { errors: number; warnings: number }
  /** How many findings of each rule were dropped by the per-rule limit. */
  truncated: Partial<Record<RuleId, number>>
}
