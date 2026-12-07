# CSS and Tailwind for RTL

## Logical properties

| Physical | Logical |
|---|---|
| `margin-left` / `margin-right` | `margin-inline-start` / `margin-inline-end` |
| `margin-left` + `margin-right` | `margin-inline` |
| `padding-left` / `padding-right` | `padding-inline-start` / `padding-inline-end` |
| `left` / `right` | `inset-inline-start` / `inset-inline-end` |
| `left` + `right` | `inset-inline` |
| `border-left` / `border-right` | `border-inline-start` / `border-inline-end` |
| `border-top-left-radius` | `border-start-start-radius` |
| `border-top-right-radius` | `border-start-end-radius` |
| `border-bottom-left-radius` | `border-end-start-radius` |
| `border-bottom-right-radius` | `border-end-end-radius` |
| `text-align: left` / `right` | `text-align: start` / `end` |
| `float: left` / `right` | `float: inline-start` / `inline-end` |
| `clear: left` / `right` | `clear: inline-start` / `inline-end` |
| `scroll-margin-left` | `scroll-margin-inline-start` |
| `scroll-padding-left` | `scroll-padding-inline-start` |
| `width` / `height` (in writing-mode-aware components) | `inline-size` / `block-size` |

Vertical properties (`top`, `margin-top`) are the same in LTR and RTL; you don't need to change them.

## Tailwind utilities (3.3+ and 4)

| Physical | Logical |
|---|---|
| `ml-4` `mr-4` `-ml-2` | `ms-4` `me-4` `-ms-2` |
| `pl-4` `pr-4` | `ps-4` `pe-4` |
| `left-0` `right-0` `-left-4` | `start-0` `end-0` `-start-4` |
| `text-left` `text-right` | `text-start` `text-end` |
| `border-l` `border-r-2` | `border-s` `border-e-2` |
| `rounded-l-lg` `rounded-r-lg` | `rounded-s-lg` `rounded-e-lg` |
| `rounded-tl` `rounded-tr` `rounded-bl` `rounded-br` | `rounded-ss` `rounded-se` `rounded-es` `rounded-ee` |
| `float-left` `float-right` | `float-start` `float-end` |
| `scroll-ml-4` `scroll-pl-4` | `scroll-ms-4` `scroll-ps-4` |
| `space-x-4` (Tailwind 3) | `gap-x-4` on the flex or grid parent |

`mx-*`, `px-*`, `inset-x-*` and `mx-auto` are symmetric and already fine.

## What has no logical version

Flip these with `rtl:` or `[dir="rtl"] &`:

| Property | LTR | RTL fix |
|---|---|---|
| `transform: translateX()` | `translate-x-4` | `rtl:-translate-x-4` |
| Off-canvas panel hidden to the side | `-translate-x-full` | `rtl:translate-x-full` |
| `background-position` | `bg-left` | `rtl:bg-right` |
| Gradients | `bg-gradient-to-r` | `rtl:bg-gradient-to-l` |
| `box-shadow` x offset | `shadow-[4px_0_8px]` | `rtl:shadow-[-4px_0_8px]` |
| `transform-origin` | `origin-left` | `rtl:origin-right` |
| Rotation that implies direction | `rotate-45` on an arrow | `rtl:-rotate-45` |
| `clip-path`, SVG paths, canvas drawing | coordinates | mirror the shape, or `scaleX(-1)` the element |

A common case is progress bars and sliders that scale from one edge: `origin-left scale-x-50` must become `rtl:origin-right`.

Using the `dir` attribute in plain CSS:

```css
.panel { transform: translateX(-100%); }
[dir="rtl"] .panel { transform: translateX(100%); }

/* Or, inside a component: */
.panel:dir(rtl) { transform: translateX(100%); }
```

`:dir(rtl)` follows the inherited direction, including `dir` on ancestors. It's supported in current Chrome, Edge, Safari and Firefox.

## Layout

- Flexbox (`flex-row`) and grid columns already follow the direction. The first child sits on the right in RTL. Don't add `flex-row-reverse` or reverse arrays for RTL.
- `justify-start` / `justify-end` and `items-start` already follow the direction; there's nothing to swap.
- Absolutely positioned decorations: decide whether they're tied to the reading direction (a badge at the start corner, so use `start-2`) or to the artwork (a light leak on the left of a photo, so keep `left-2` and add `data-rtl-ignore` for the audit).
- Sticky sidebars, drawers and toasts: use `start-0` / `end-0`, and flip their enter animation.
- Scroll containers: `scrollLeft` is 0 at the start in RTL and becomes negative as you scroll in current browsers. Avoid computing positions from `scrollLeft`; use `scrollIntoView` or `scrollBy({ left: dir * amount })`.

## Bilingual stylesheets

Write logical utilities everywhere, then use `rtl:`/`ltr:` only for the exceptions above. If you find yourself writing `ml-4 rtl:ml-0 rtl:mr-4`, write `ms-4` instead.
