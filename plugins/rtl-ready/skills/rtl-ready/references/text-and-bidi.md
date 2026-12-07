# Text, numbers and bidi

Browsers order mixed text with the Unicode Bidirectional Algorithm (UBA). Letters have a strong direction (Arabic and Hebrew are right-to-left, Latin is left-to-right). Digits are weak. Spaces, punctuation, `+`, `#` and `@` are neutral and take the direction of what surrounds them. Most "my text is in the wrong order" bugs are neutrals at the edge of an LTR run inside an RTL paragraph.

## What breaks, and the fix

| Source text in an RTL element | Displays as | Fix |
|---|---|---|
| `+962 79 123 4567` | `4567 123 79 962+` | `<bdi>` or `dir="ltr"` |
| `079 123 4567` | `4567 123 079` | `<bdi>` or `dir="ltr"` |
| `Next.js!` | `!Next.js` | `<bdi>` |
| `256 GB` / `10:30 AM` | `GB 256` / `AM 10:30` | `<bdi>` |
| `iPhone 15` / `SAR 120` | fine (the number follows the Latin word) | nothing |
| `#launch` / `@handle` | `launch#` / `handle@` | `<bdi>` |
| `info@example.com` in a sentence | usually fine | `<bdi>` if it ends a sentence |
| `2026` / `1,250` / `10:30` | fine | nothing |

Paired brackets and quotes resolve together, so `(ynet)` and `"Hello"` display correctly.

## Isolation tools

- `<bdi>…</bdi>`: isolates the content and detects its direction from the first strong character. Best for values from data (names, usernames, product names).
- `<span dir="ltr">…</span>`: forces LTR and isolates. Best for values you know are LTR: phone numbers, emails, URLs, code, SKUs.
- `dir="auto"`: on any element, picks the direction from the first strong character. Use it for user-generated text (comments, chat messages, search results) and for `<input>`/`<textarea>` where users may type either language.
- CSS `unicode-bidi: isolate` (with `direction`), or `unicode-bidi: plaintext` on a block to let each paragraph choose its own direction.

Don't use `unicode-bidi: bidi-override` unless you mean to force character order (almost never in UI). Don't insert LRM/RLM characters into data; isolate in the markup instead.

## Phone numbers and links

```html
<p>اتصل بنا على <a href="tel:+962791234567" dir="ltr">+962 79 123 4567</a></p>
```

Keep the `tel:` value without spaces. For WhatsApp links, the visible number gets `dir="ltr"` the same way.

Spacing next to an isolated value: logical margins on the isolated element follow *its* direction. In the example above, `ms-3` on the `<a dir="ltr">` becomes a left margin, so the gap between the Arabic label and the number disappears. Use `gap` on the flex parent, or put `me-3` on the Arabic label.

## Forms

- `type="email"`, `type="tel"`, `type="url"`, usernames, passwords and code fields get `dir="ltr"`. Keep the label and error text RTL.
- If LTR fields must still line up with RTL fields visually, add `text-align: right` (`text-right`) to the LTR input. Its content still flows LTR.
- Free-text fields (name, address, message) get `dir="auto"` so they follow whatever the user types.
- Placeholders follow the input's direction. An English placeholder in an RTL field has the same punctuation problems as other text.

## Numbers

- Format numbers and dates with `Intl` and the user's locale. Choose Arabic-Indic or Western digits deliberately: add `-u-nu-latn` or `-u-nu-arab` to the locale (`ar-SA-u-nu-latn`).
- Inputs that accept numbers should accept both digit sets. Convert Arabic-Indic (٠-٩, U+0660–0669) and Persian (۰-۹, U+06F0–06F9) digits to 0-9 before parsing.
- Percentages and currency: let `Intl.NumberFormat` place the symbols: `new Intl.NumberFormat('ar-AE', { style: 'currency', currency: 'AED' })`.

## Punctuation

Arabic uses its own comma `،` (U+060C), semicolon `؛` (U+061B) and question mark `؟` (U+061F). Use them in Arabic copy instead of `,` `;` `?`. Quotation marks are commonly `«…»` in Arabic and `"…"` in Hebrew.

## Strings in code

- Never build sentences by concatenating translated fragments; word order differs. Use full translated strings with placeholders (ICU MessageFormat, next-intl, i18next).
- Arabic has six plural forms (zero, one, two, few, many, other). Use `Intl.PluralRules('ar')` or your i18n library's plural support; don't hard-code `count === 1`.
- Truncation with `text-overflow: ellipsis` works in RTL (the ellipsis goes on the left) as long as `dir` is set.
