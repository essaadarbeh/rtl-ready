export interface ClassSuggestion {
  from: string
  to: string
}

// Physical Tailwind utilities and their logical equivalents (Tailwind 3.3+ and 4).
// Each pattern must be followed by "-" or the end of the class, so "rounded-lg",
// "border-lime-500" and "prose" are never matched.
const PREFIXES: Array<[RegExp, string]> = [
  [/^(-?)scroll-ml(?=-)/, '$1scroll-ms'],
  [/^(-?)scroll-mr(?=-)/, '$1scroll-me'],
  [/^scroll-pl(?=-)/, 'scroll-ps'],
  [/^scroll-pr(?=-)/, 'scroll-pe'],
  [/^(-?)ml(?=-)/, '$1ms'],
  [/^(-?)mr(?=-)/, '$1me'],
  [/^pl(?=-)/, 'ps'],
  [/^pr(?=-)/, 'pe'],
  [/^(-?)left(?=-)/, '$1start'],
  [/^(-?)right(?=-)/, '$1end'],
  [/^border-l(?=-|$)/, 'border-s'],
  [/^border-r(?=-|$)/, 'border-e'],
  [/^rounded-tl(?=-|$)/, 'rounded-ss'],
  [/^rounded-tr(?=-|$)/, 'rounded-se'],
  [/^rounded-bl(?=-|$)/, 'rounded-es'],
  [/^rounded-br(?=-|$)/, 'rounded-ee'],
  [/^rounded-l(?=-|$)/, 'rounded-s'],
  [/^rounded-r(?=-|$)/, 'rounded-e'],
]

const EXACT: Record<string, string> = {
  'text-left': 'text-start',
  'text-right': 'text-end',
  'float-left': 'float-start',
  'float-right': 'float-end',
  'clear-left': 'clear-start',
  'clear-right': 'clear-end',
}

/** Split "md:hover:!ml-4" into its variant prefix "md:hover:" and the utility "!ml-4". */
function splitVariants(cls: string): [string, string] {
  let depth = 0
  let cut = 0
  for (let i = 0; i < cls.length; i++) {
    const ch = cls[i]
    if (ch === '[' || ch === '(') depth++
    else if (ch === ']' || ch === ')') depth--
    else if (ch === ':' && depth === 0) cut = i + 1
  }
  return [cls.slice(0, cut), cls.slice(cut)]
}

function convertUtility(utility: string): string | null {
  let important = ''
  let base = utility
  if (base.startsWith('!')) {
    important = '!'
    base = base.slice(1)
  }
  let trailing = ''
  if (base.endsWith('!')) {
    trailing = '!'
    base = base.slice(0, -1)
  }
  const exact = EXACT[base]
  if (exact) return important + exact + trailing
  for (const [pattern, replacement] of PREFIXES) {
    if (pattern.test(base)) return important + base.replace(pattern, replacement) + trailing
  }
  return null
}

/**
 * Find physical Tailwind classes (ml-4, text-left, rounded-r-lg…) and suggest
 * logical replacements (ms-4, text-start, rounded-e-lg…). Classes that already
 * sit behind an `rtl:` or `ltr:` variant are left alone, since they are
 * deliberately direction-specific.
 */
export function suggestLogicalClasses(classes: Iterable<string>): ClassSuggestion[] {
  const suggestions: ClassSuggestion[] = []
  const seen = new Set<string>()
  for (const cls of classes) {
    if (!cls || seen.has(cls)) continue
    seen.add(cls)
    const [variants, utility] = splitVariants(cls)
    if (/(^|:)(rtl|ltr):/.test(variants)) continue
    const converted = convertUtility(utility)
    if (converted) suggestions.push({ from: cls, to: variants + converted })
  }
  return suggestions
}

/** True for Tailwind's space-x-* utilities, which use physical margins in Tailwind 3. */
export function isSpaceX(cls: string): boolean {
  const [, utility] = splitVariants(cls)
  return /^-?space-x-/.test(utility.replace(/^!/, ''))
}
