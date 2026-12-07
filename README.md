# rtl-ready

**Make AI coding agents build right-to-left UI correctly.** RTL rules for Claude Code, Cursor, Codex and other agents, plus a browser audit that finds RTL bugs on the running page, for Arabic, Hebrew, Persian and Urdu.

Ask an agent for an Arabic version of your site and you get a page that looks right at a glance:

- `ml-4`, `left-0` and `text-left` everywhere, so spacing and badges sit on the wrong side
- phone numbers that show as `962 79 123 4567+`
- `tracking-wide` on Arabic headings, which can pull the joined letters apart depending on the browser
- chevrons that point backwards, carousels and GSAP animations that slide the wrong way
- Inter with no Arabic glyphs, so Arabic falls back to whatever font the device has

rtl-ready fixes this in two parts:

1. **A skill** that teaches the agent RTL while it writes code: logical properties, bidi isolation, which icons to mirror, Arabic typography, digits and dates, and framework recipes.
2. **An audit** (`npx rtl-ready audit <url>`) that loads the page in a headless browser and reports real RTL bugs with the element and the fix. The agent runs it, fixes what it finds, and runs it again.

```text
$ npx rtl-ready audit http://localhost:3000/ar

✖ unisolated-ltr (3)
  div.grid > section:nth-of-type(2) > p.promo.text-left:nth-of-type(3) > span.code  "#NAGHAM10"
    The leading symbol jumps to the other end in RTL ("+962" shows as "962+", "#tag" as "tag#").
    fix: Wrap the value in <bdi> or <span dir="ltr">, or give the element dir="ltr" / unicode-bidi: isolate.
  div.grid > section:nth-of-type(2) > div.help:nth-of-type(5) > a  "+962 79 123 4567"
    The leading symbol jumps to the other end in RTL ("+962" shows as "962+", "#tag" as "tag#").
    fix: Wrap the value in <bdi> or <span dir="ltr">, or give the element dir="ltr" / unicode-bidi: isolate.
  section:nth-of-type(2) > div.specs:nth-of-type(3) > span.chip:nth-of-type(1) > span  "40 dB" (warning)
    A number at the start of Latin text moves to the end in RTL ("256 GB" shows as "GB 256").
    fix: Wrap the value in <bdi> or <span dir="ltr">, or give the element dir="ltr" / unicode-bidi: isolate.

▲ physical-direction (3)
  div.grid > section:nth-of-type(1) > div.visual:nth-of-type(1) > span.badge.left-4  "جديد"
    Stays on the same side when the direction flips: left/right positioning (computed left 16px, right 522.984px).
    fix: Tailwind: left-4 → start-4
  main.wrap > div.grid > section:nth-of-type(2) > p.promo.text-left:nth-of-type(3)  "استخدم الكود #NAGHAM10 للحصول على خصم إضافي عند الدفع"
    Stays on the same side when the direction flips: padding-left 16px / padding-right 14px; border-left 4px / border-right 0px; text-align: left.
    fix: Tailwind: text-left → text-start, pl-4 → ps-4, border-l-4 → border-s-4
  …

…

2 errors, 10 warnings
```

When the element uses Tailwind, the fix names the exact classes. On a real site it suggested `pl-2 → ps-2, md:ml-[42%] → md:ms-[42%]`.

## Install

### Claude Code (plugin)

```text
/plugin marketplace add essaadarbeh/rtl-ready
/plugin install rtl-ready@rtl-ready
```

This adds the `rtl-ready` skill, which Claude uses automatically for RTL work, and the `/rtl-ready:audit` command, which audits your dev server and fixes what it finds.

### Claude Code (project skill), Cursor, Codex and others

```sh
npx rtl-ready init            # .claude/skills/rtl-ready (Claude Code)
npx rtl-ready init --agents   # adds an RTL section to AGENTS.md (Codex, Cursor, Jules, others)
npx rtl-ready init --cursor   # .cursor/rules/rtl-ready.mdc
```

Commit the files so everyone on the team, and every agent, gets the same rules.

### The audit on its own

```sh
npx rtl-ready audit http://localhost:3000/ar
```

It needs Node 20+ and a Chromium browser. It uses your installed Chrome or Edge, so usually there's nothing to install. Otherwise run `npx playwright install chromium`, or point `RTL_READY_CHROME` at a Chromium executable.

## What the audit checks

| Rule | Severity | Finds |
|---|---|---|
| `missing-dir` | error | Mostly Arabic or Hebrew text on a page whose direction is LTR |
| `horizontal-overflow` | error | Elements past the edge that make the page scroll sideways (off-canvas menus are the usual cause) |
| `unisolated-ltr` | error / warning | Phone numbers, `#tags`, `@handles`, spaced digit groups, and Latin text with trailing punctuation or numbers that the bidi algorithm will reorder |
| `arabic-letter-spacing` | warning | letter-spacing on Arabic-script text, which some browsers apply between joined letters |
| `physical-direction` | warning | Margins, padding, borders, radius, `left`/`right`, `float` and `text-align` that stay on the same side when the direction flips, with Tailwind replacements |
| `unmirrored-icon` | warning | Arrows, chevrons and back/next icons that point the same way in both directions |
| `ltr-input` | warning | Email, phone and URL inputs without `dir="ltr"` |
| `font-fallback` | warning | Arabic text rendered in a system fallback font instead of your web font |
| `tight-line-height` | warning | Multi-line or clipped Arabic text with line-height below 1.2 |
| `arabic-italic` | warning | Italic Arabic, which browsers fake by slanting |
| `missing-lang` | warning | RTL pages without a matching `lang` |

### How it finds physical CSS without your source code

The audit records every element's computed margins, padding, borders, radius, position, float and text-align. It then flips the page direction and records them again. Logical CSS (`ms-4`, `margin-inline-start`, `rtl:` variants) swaps sides when the direction flips; physical CSS (`ml-4`, `left: 0`) doesn't. So it works with any framework or CSS approach, including CSS-in-JS and compiled Tailwind, and the Tailwind suggestions come from the element's classes.

Centered elements, elements inside `dir="ltr"` islands and anything marked `data-rtl-ignore` are skipped. The font check asks Chrome which font actually rendered each Arabic text node.

### Options

```text
--force-rtl          Set dir="rtl" before auditing (preview an LTR site in RTL)
--mobile             Use a 390×844 phone viewport
--viewport <WxH>     Viewport size, default 1280x800
--ignore <selector>  Skip matching elements (repeatable)
--wait <ms>          Extra wait after load, for animations or late content
--timeout <ms>       Page load timeout, default 30000
--max <n>            Most findings shown per rule, default 10
--screenshot <dir>   Save a full-page screenshot of each audited page
--json               Print JSON (for agents and CI)
--strict             Exit with code 1 on warnings too
```

Exit code 0 means no errors, 1 means problems were found, and 2 means the audit couldn't run.

Mark intentional exceptions in your markup, such as a decorative shape pinned to one side, or icons your code already swaps per locale:

```html
<div class="absolute left-0" data-rtl-ignore>…</div>
```

### In CI

```yaml
- run: npm run build && npm run start &
- run: npx wait-on http://localhost:3000
- run: npx rtl-ready audit http://localhost:3000/ar http://localhost:3000/ar/contact
```

### From code

```ts
import { audit } from 'rtl-ready'

const [report] = await audit('http://localhost:3000/ar', { viewport: { width: 390, height: 844 } })
console.log(report.totals, report.findings)
```

## What the skill covers

[`SKILL.md`](plugins/rtl-ready/skills/rtl-ready/SKILL.md) holds the rules the agent always loads. Details are in references it reads when needed:

- [CSS and Tailwind](plugins/rtl-ready/skills/rtl-ready/references/css-and-tailwind.md): the full logical-property mapping, and what has no logical form (transforms, gradients, shadows)
- [Text and bidi](plugins/rtl-ready/skills/rtl-ready/references/text-and-bidi.md): isolation, phone numbers, forms, digits, plurals
- [Icons and motion](plugins/rtl-ready/skills/rtl-ready/references/icons-and-motion.md): what to mirror, carousels, GSAP and horizontal scroll
- [Typography](plugins/rtl-ready/skills/rtl-ready/references/typography.md): Arabic, Hebrew, Persian and Urdu fonts, line height, why no letter-spacing or italic
- [Frameworks](plugins/rtl-ready/skills/rtl-ready/references/frameworks.md): Next.js, Tailwind, shadcn/Radix, MUI, React Native, Flutter, SwiftUI, email

## Contributing

RTL covers many languages, frameworks and conventions. Most of it is knowledge one person can't hold. Contributions that help most:

- **Language expertise**: Hebrew, Persian, Urdu, Kurdish, Pashto and others. Review the rules for your language and add what's missing.
- **Framework recipes**: Vue/Nuxt, Svelte, Angular, Astro, Remix, Laravel and Rails views.
- **New audit checks**, with a fixture page that shows the bug.
- **False positives**: if the audit flags something that is correct, open an issue with the URL or a minimal HTML page.

See [CONTRIBUTING.md](CONTRIBUTING.md). Issues labeled **good first issue** are a good start.

## License

[MIT](LICENSE)
