/** Hebrew, Arabic, Syriac, Thaana, NKo, Samaritan and Arabic presentation forms. */
export const RTL_CHARS = /[֐-ࣿיִ-﷿ﹰ-﻿]/
export const RTL_CHARS_GLOBAL = /[֐-ࣿיִ-﷿ﹰ-﻿]/g
/** Arabic script only (Arabic, Persian, Urdu…): the scripts where letters join. */
export const ARABIC_CHARS = /[؀-ۿݐ-ݿࡰ-ࣿﭐ-﷿ﹰ-﻿]/
export const LATIN_LETTERS_GLOBAL = /[A-Za-zÀ-ɏ]/g

export type UnisolatedReason =
  | 'leading-neutral'
  | 'spaced-digits'
  | 'trailing-punctuation'
  | 'latin-and-digits'
  | 'phone-in-rtl-text'

/**
 * Decide whether a piece of text will be displayed in the wrong order when it
 * sits, without isolation, in a right-to-left paragraph. Returns why, or null
 * when the text is safe.
 *
 * The cases come from the Unicode Bidirectional Algorithm: neutral characters
 * (spaces, "+", brackets, punctuation) at the edge of a left-to-right run take
 * the paragraph's direction, so they jump to the other side of the run, and
 * numbers separated by spaces are laid out right to left as groups.
 */
export function unisolatedReason(text: string): UnisolatedReason | null {
  const t = text.trim()
  if (t.length < 2) return null

  if (RTL_CHARS.test(t)) {
    // Inside Arabic or Hebrew text, phone numbers are the common breakage.
    if (/(^|[^\d])\+\d/.test(t) || /\d{2,}[  ]\d{2,}[  ]\d{2,}/.test(t)) return 'phone-in-rtl-text'
    return null
  }

  const hasLatin = /[A-Za-z]/.test(t)
  const hasDigit = /\d/.test(t)
  if (!hasLatin && !hasDigit) return null

  // Brackets and quotes are safe: paired brackets resolve together, and quotes look alike.
  if (/^[+#@]/.test(t)) return 'leading-neutral'
  if (/\d[  ]+\d/.test(t)) return 'spaced-digits'
  if (hasLatin && /[.!?:;,)\]}»”’]$/.test(t)) {
    // A closing bracket or quote paired with an opener in the same text resolves correctly.
    const opener: Record<string, string> = { ')': '(', ']': '[', '}': '{', '»': '«', '”': '“', '’': '‘' }
    const last = t[t.length - 1]!
    if (!(opener[last] && t.includes(opener[last]!))) return 'trailing-punctuation'
  }
  // A number after a Latin word takes its direction ("iPhone 15", "SAR 120" are fine). A number
  // at the start, before a Latin word, starts the run in RTL and moves to the end ("256 GB").
  if (hasLatin && hasDigit && /^\d[\d.,:]*[  ]+[A-Za-z]/.test(t)) return 'latin-and-digits'
  return null
}

export const UNISOLATED_MESSAGES: Record<UnisolatedReason, string> = {
  'leading-neutral': 'The leading symbol jumps to the other end in RTL ("+962" shows as "962+", "#tag" as "tag#").',
  'spaced-digits': 'Digit groups separated by spaces are shown in reverse order in RTL (079 123 4567 shows as 4567 123 079).',
  'trailing-punctuation': 'The trailing punctuation jumps to the start of the text in RTL ("Next.js!" shows as "!Next.js").',
  'latin-and-digits': 'A number at the start of Latin text moves to the end in RTL ("256 GB" shows as "GB 256").',
  'phone-in-rtl-text': 'A phone number inside Arabic or Hebrew text can show with its parts reversed.',
}

/** Words that mark an icon as pointing in a horizontal direction. */
const DIRECTIONAL_ICON =
  /(arrow|chevron|caret|angle|triangle|navigate|keyboard-arrow)[-_ ]?(left|right|back|forward|next|prev|previous|start|end)|(left|right)[-_ ]?(arrow|chevron|caret|angle)|(^|[^a-z])(back|forward|next|prev|previous)([^a-z]|$)/i

/** Icons whose names say they point left or right, which usually should mirror in RTL. */
export function isDirectionalIconName(name: string): boolean {
  if (!name) return false
  // Media controls keep their direction in RTL; so do text-direction icons.
  if (/(play|pause|skip|fast-?forward|rewind|media|text-direction|format-textdirection)/i.test(name)) return false
  return DIRECTIONAL_ICON.test(name)
}

/** Share of letters that are in an RTL script. */
export function rtlShare(text: string): { rtl: number; latin: number; share: number } {
  const rtl = (text.match(RTL_CHARS_GLOBAL) || []).length
  const latin = (text.match(LATIN_LETTERS_GLOBAL) || []).length
  const total = rtl + latin
  return { rtl, latin, share: total === 0 ? 0 : rtl / total }
}

const GENERIC_FAMILIES = new Set([
  'serif',
  'sans-serif',
  'monospace',
  'cursive',
  'fantasy',
  'system-ui',
  'ui-serif',
  'ui-sans-serif',
  'ui-monospace',
  'ui-rounded',
  'math',
  'emoji',
  'fangsong',
  '-apple-system',
  'blinkmacsystemfont',
])

/** The font-family list as lowercase names without quotes. */
export function parseFontFamily(value: string): string[] {
  return value
    .split(',')
    .map((f) => f.trim().replace(/^["']|["']$/g, '').toLowerCase())
    .filter(Boolean)
}

export function isGenericFamily(name: string): boolean {
  return GENERIC_FAMILIES.has(name.toLowerCase())
}
