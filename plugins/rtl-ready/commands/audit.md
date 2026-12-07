---
description: Audit a running page for RTL bugs and fix them
argument-hint: "[url] [--mobile] [--force-rtl]"
---

Audit a page for right-to-left (RTL) problems and fix what it finds, following the rtl-ready skill.

1. Work out the URL to audit. Use `$ARGUMENTS` if it contains one. Otherwise find the project's dev server (check `package.json` scripts and whether it's already running) and use its RTL route, such as `http://localhost:3000/ar`. If no dev server is running, start it in the background first. If the site has no RTL version yet, audit the main page with `--force-rtl`.
2. Run the audit at desktop and phone widths, passing on any flags from `$ARGUMENTS`:
   `npx -y rtl-ready@latest audit <url> --json`
   `npx -y rtl-ready@latest audit <url> --mobile --json`
3. For each finding, locate the element in the source code from its selector, snippet and classes. Fix every error. Fix warnings unless they're intentional; for intentional ones, add `data-rtl-ignore` to the element and say why in your summary.
4. Make fixes the way the skill describes: logical properties and utilities, `<bdi>` or `dir="ltr"` for LTR values, mirrored directional icons, no letter-spacing or italic on Arabic. Don't silence findings by removing content.
5. Run the audit again and repeat until there are no errors.
6. Summarize what you changed per rule, what you left and why, and anything the audit can't check that the user should look at in a browser (translations, line breaks, images).
