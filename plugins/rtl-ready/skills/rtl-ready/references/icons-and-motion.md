# Icons, images and motion in RTL

## Icons

Mirror an icon when it shows direction along the reading line, or progress through time in reading order.

| Mirror in RTL | Don't mirror |
|---|---|
| Back / forward, previous / next arrows | Play, pause, fast-forward, rewind (media controls follow tape direction) |
| Chevrons in breadcrumbs, menus, accordions that open sideways, carousels | Clocks, history and refresh icons drawn clockwise |
| Reply / forward / send arrows | Checkmarks, close (×), plus, search |
| Undo / redo (they swap meaning and position) | Logos, brand marks, flags |
| Progress bars, sliders, steppers, "open in sidebar" | Objects from the real world: hands, guitars, cameras, a person walking |
| List indent / outdent, text-align icons | Numbers and Latin letters inside icons |

How to mirror:

```tsx
// Tailwind
<ChevronRight className="rtl:-scale-x-100" />

// CSS
[dir="rtl"] .icon-directional { transform: scaleX(-1); }
```

If an icon already has a transform (a rotated chevron in an accordion), combine them in one transform or put the mirror on a wrapper, because two `transform` declarations override each other.

When you choose icons per locale in code (for example rendering `ChevronLeft` for Arabic), keep that logic in one helper and mark the icons with `data-rtl-ignore`, so the audit doesn't ask you to mirror them again.

## Images

- Photos are not mirrored. Mirroring a photo changes text, logos and faces in it.
- Illustrations that point somewhere (a character looking toward the text, an arrow drawn in artwork) may need an RTL version.
- Screenshots of UI should be taken from the RTL version of the product.

## Carousels and sliders

Pass the direction to the library instead of reversing the slides:

- Embla: `useEmblaCarousel({ direction: 'rtl' })`, with `dir="rtl"` on the carousel element.
- Swiper: set `dir="rtl"` on the Swiper container.
- Keen Slider: `rtl: true` in the options.
- A native `scroll-snap` row works without changes; its start is on the right in RTL.

"Next" moves to the left in RTL. The keyboard arrows should follow what's on screen: the left arrow key moves to the next slide in RTL.

## Animation

All horizontal motion values are physical: GSAP `x`, `xPercent`, Framer Motion `x`, CSS `translateX`, Lenis horizontal scroll, ScrollTrigger horizontal pinned sections.

```ts
const dir = document.documentElement.dir === 'rtl' ? -1 : 1

gsap.from('.card', { x: 60 * dir, opacity: 0, stagger: 0.08 })

// Horizontal scroll section: move toward the end of the reading direction.
gsap.to(track, {
  x: () => -(track.scrollWidth - window.innerWidth) * dir,
  scrollTrigger: { trigger: section, pin: true, scrub: true, end: () => `+=${track.scrollWidth}` },
})
```

- Read the direction once, when the animation is created. If the language switches without a full reload, rebuild the animations (or reload the page; it's simpler and avoids stale ScrollTrigger measurements).
- Text reveal effects that split text into characters break Arabic joining. Split Arabic by words or lines instead (GSAP SplitText `type: 'words,lines'`).
- Marquees and tickers should run toward the start side in RTL: right to left in LTR becomes left to right in RTL.
- Respect `prefers-reduced-motion` in both directions.
