# Typography for RTL scripts

## Fonts

Latin-only fonts (Inter, Geist, Manrope, Satoshi, most display fonts) have no Arabic or Hebrew glyphs. The browser then picks a system font for those letters, which differs between Windows, macOS, Android and iOS, so your design looks different on every device. Always load a font for the RTL script.

| Script | Sans-serif | Other styles |
|---|---|---|
| Arabic | IBM Plex Sans Arabic, Noto Sans Arabic, Tajawal, Cairo, Almarai, Readex Pro, Rubik (check weights) | Noto Kufi Arabic (geometric), Noto Naskh Arabic and Amiri (book and editorial), Reem Kufi, Lalezar (display) |
| Hebrew | Heebo, Assistant, Rubik, Noto Sans Hebrew, Secular One | Frank Ruhl Libre, David Libre (serif) |
| Persian | Vazirmatn, Noto Sans Arabic | Sahel, Samim (community fonts) |
| Urdu | Noto Nastaliq Urdu | Noto Naskh Arabic for UI text where Nastaliq is too tall |

Check the weights you use exist in the Arabic font. Many Arabic families ship fewer weights than their Latin counterparts, and a missing bold is faked by the browser.

Next.js (`next/font/google`):

```ts
import { IBM_Plex_Sans_Arabic, Inter } from 'next/font/google'

const inter = Inter({ subsets: ['latin'], variable: '--font-latin' })
const plexArabic = IBM_Plex_Sans_Arabic({
  subsets: ['arabic'],
  weight: ['400', '500', '700'],
  variable: '--font-arabic',
})

// Latin first, then Arabic: each script uses the font that has it.
// font-family: var(--font-latin), var(--font-arabic), system-ui, sans-serif;
```

Putting the Latin font first and the Arabic font second makes mixed text work: Latin characters come from the first font, Arabic characters from the second. Alternatively, switch the whole stack per language with `:lang(ar) { font-family: var(--font-arabic), sans-serif; }`.

## Arabic-script rules

Arabic, Persian and Urdu letters connect to each other. These CSS habits from Latin design break them:

- **letter-spacing**: browsers disagree. Chrome keeps joined letters together and only spaces the gaps between words and unjoined letters; other engines may insert space between the connected letters, and the joins become gaps. Use `letter-spacing: normal`. In Tailwind, don't put `tracking-*` on Arabic text, or add `rtl:tracking-normal`. If you want a looser feel, use a wider font or more word spacing, not letter spacing.
- **italic / oblique**: Arabic has no italic. The browser slants the glyphs, which looks broken. Emphasize with weight, color or a highlight. `em:lang(ar), i:lang(ar) { font-style: normal; }`
- **uppercase / small caps**: no effect. Headings that rely on `uppercase tracking-widest` for hierarchy need another treatment in Arabic, such as size, weight or color.
- **Splitting text into characters** for animations breaks the joins. Split by words.
- **Kashida (tatweel, ـ)** stretches words. Don't insert it to justify text; use `text-align: start` rather than `justify` for UI text.

Hebrew letters don't connect, so letter-spacing and character animation are acceptable there. Hebrew has no italic tradition either, so prefer weight for emphasis.

## Size and line height

- Arabic glyphs look smaller than Latin at the same font size (smaller x-height relative to the em). Increase Arabic text by about 1 to 2px, or 10 to 15%, so both languages look balanced. CSS `font-size-adjust` can also help.
- Arabic needs more line height for its tall letters, descenders and harakat:
  - body text: 1.6 to 1.8
  - headings: 1.3 to 1.5
  - Urdu Nastaliq: about 2 or more
- Line height below about 1.2 clips harakat and makes lines touch. Watch for this especially on elements with `overflow: hidden` and in buttons with a fixed height.

## Line length and breaking

- Arabic words are longer on average than English ones. Translated labels can be 20 to 30% longer; leave room in buttons and navigation.
- Arabic doesn't hyphenate. Avoid `hyphens: auto` and long unbreakable labels in narrow columns.
- Don't justify short lines of Arabic text. Justification without kashida creates large word gaps.
