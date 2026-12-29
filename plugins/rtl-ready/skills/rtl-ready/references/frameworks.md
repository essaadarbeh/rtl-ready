# Framework recipes

## Next.js (App Router)

```tsx
// app/[locale]/layout.tsx
const RTL = new Set(['ar', 'he', 'fa', 'ur'])

export default async function RootLayout({
  children,
  params,
}: {
  children: React.ReactNode
  params: Promise<{ locale: string }>
}) {
  const { locale } = await params
  return (
    <html lang={locale} dir={RTL.has(locale) ? 'rtl' : 'ltr'}>
      <body>{children}</body>
    </html>
  )
}
```

- Set `dir` on the server so the first paint is already correct. Setting it in `useEffect` makes the page flash in LTR.
- If the language switch is a client-side navigation between `/en` and `/ar`, the root layout re-renders and `dir` updates, but scroll-driven animations (GSAP ScrollTrigger, Lenis) keep their old measurements. Either rebuild them on locale change or make the switch a full page load (a plain `<a href>`).
- next-intl and similar libraries give you the locale; the `dir` logic is still yours.

## Angular (CDK)

- Set the initial locale on `<html lang="ar" dir="rtl">` before the first paint (on the server for SSR). Keep these document attributes in sync if the app switches its global locale.
- Import `BidiModule` from `@angular/cdk/bidi` in the component that owns the direction boundary. Bind `[dir]`, not just `[attr.dir]`, so the CDK `Dir` directive also provides direction to descendants.

```ts
import { BidiModule, Direction } from '@angular/cdk/bidi'
import { Component, signal } from '@angular/core'
import { DirectionAwareComponent } from './direction-aware.component'

@Component({
  selector: 'app-shell',
  imports: [BidiModule, DirectionAwareComponent],
  template: '<section [dir]="direction()"><app-direction-aware /></section>',
})
export class ShellComponent {
  readonly direction = signal<Direction>('rtl')
}
```

- In a descendant component declared inside the boundary, inject `Directionality`. Read its initial `value` in `ngOnInit` (the parent's bound direction may not be set during construction) and subscribe to `change` if the locale can switch:

```ts
import { Direction, Directionality } from '@angular/cdk/bidi'
import { DestroyRef, inject, signal } from '@angular/core'
import { takeUntilDestroyed } from '@angular/core/rxjs-interop'

// Inside the descendant component class:
private readonly bidi = inject(Directionality)
private readonly destroyRef = inject(DestroyRef)
readonly direction = signal<Direction>('ltr')

ngOnInit() {
  this.direction.set(this.bidi.value)
  this.bidi.change.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(dir => {
    this.direction.set(dir)
  })
}
```

- Do not assume changing the document's `dir` attribute alone emits a CDK direction change; update the bound directive. Use nested `dir="ltr"` boundaries for LTR islands.
- CDK overlays are rendered outside the normal DOM subtree. Pass the current direction explicitly in the overlay configuration (for example `overlay.create({ direction: bidi.value })`); update existing overlays via `setDirection` or recreate them if the locale changes.
- Use logical CSS properties in component styles and mirror only genuinely directional icons. Follow the [CDK bidirectionality guide](https://material.angular.dev/cdk/bidi/overview).

## Tailwind CSS

- Tailwind 3.3+ and 4 include logical utilities (`ms-`, `me-`, `ps-`, `pe-`, `start-`, `end-`, `text-start`, `rounded-s`, `border-s`) and the `rtl:` / `ltr:` variants, which read the `dir` attribute.
- No plugin is needed. Older plugins such as `tailwindcss-rtl` were for versions before 3.3.

## shadcn/ui and Radix

Radix primitives read direction from context. Wrap the app:

```tsx
import { DirectionProvider } from '@radix-ui/react-direction'

<DirectionProvider dir={dir}>{children}</DirectionProvider>
```

Without it, menus, sliders, tabs and keyboard navigation behave as LTR even on an RTL page. shadcn/ui components are built on Radix, so this applies to them. Also replace physical classes inside copied components (`ml-auto`, `pl-8`, `left-2`) with logical ones.

## MUI

```tsx
const theme = createTheme({ direction: 'rtl' })
```

MUI also needs its styles flipped through an Emotion cache with the `stylis-plugin-rtl` plugin, and `dir="rtl"` on `<html>`. Follow MUI's "Right-to-left" guide for your version.

## React Native and Expo

- `I18nManager.forceRTL(true)` and `I18nManager.allowRTL(true)`, then reload the app. Changing direction at runtime requires a restart.
- Flexbox `row` already follows the direction. Use `start` / `end` style properties (`marginStart`, `paddingEnd`, `start`, `end`) instead of `left` / `right`.
- `I18nManager.isRTL` tells you the current direction for transforms and animations.

## Flutter

- Use `EdgeInsetsDirectional`, `AlignmentDirectional`, `PositionedDirectional` and `BorderRadiusDirectional` instead of their LTR-only versions.
- `MaterialApp` with `supportedLocales` and `localizationsDelegates` sets the `Directionality` automatically. Wrap a subtree in `Directionality(textDirection: TextDirection.ltr, …)` for LTR islands such as phone numbers.

## SwiftUI and UIKit

- SwiftUI uses `leading` / `trailing`, which already follow the direction. Mirror custom directional images with `.flipsForRightToLeftLayoutDirection(true)`.
- UIKit: use leading / trailing constraints, `semanticContentAttribute`, and `imageFlippedForRightToLeftLayoutDirection()` for directional images.

## Email (HTML email)

- Set `dir="rtl"` on `<html>` and on the main table, and `align="right"` on table cells, because many email clients ignore CSS logical properties.
- Use inline styles and test in Gmail and Outlook, which handle `direction` inconsistently.
