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
