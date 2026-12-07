# Contributing

Thanks for helping make RTL less painful. There are two halves to this project, and you can help with either:

- **The skill** (`plugins/rtl-ready/skills/rtl-ready/`): Markdown rules that agents read. No code needed.
- **The audit** (`src/`): TypeScript that runs in a headless browser.

## Reporting a problem

- **The audit flags something that is correct (false positive):** open an issue with the URL, or better, a minimal HTML page that reproduces it, plus the finding it printed.
- **The audit misses a real RTL bug:** describe the bug and how it looks, with a screenshot if you can.
- **A rule in the skill is wrong or missing for your language or framework:** say which, and link a source if there is one (a style guide, platform documentation, the Unicode standard).

## Setting up

You need Node 22+ for the test runner, and Chrome, Edge or `npx playwright install chromium` for the browser tests.

```sh
git clone https://github.com/essaadarbeh/rtl-ready.git
cd rtl-ready
npm install
npm test
```

| Command | What it does |
|---|---|
| `npm test` | Build, then run unit and browser tests |
| `npm run test:unit` | Unit tests only (no browser) |
| `npm run typecheck` | Check types |
| `npm run build` | Build `dist/` |
| `npm run check` | Everything CI runs |
| `node dist/cli.js audit <url>` | Run your local build |

## How the code is organized

| Path | What it is |
|---|---|
| `src/page/audit.ts` | Runs inside the audited page. All DOM checks live here. |
| `src/shared/` | Pure functions used by the page script: text classification, Tailwind class mapping, types |
| `src/node/run.ts` | Starts the browser, injects the page script, runs the font check over CDP |
| `src/node/report.ts` | Text and JSON output |
| `src/cli.ts` | Command-line interface |
| `test/fixtures/` | HTML pages with known RTL bugs (`bad.html`) and without (`good.html`) |
| `plugins/rtl-ready/` | The Claude Code plugin: skill, references and command |

## Adding an audit check

1. Add the rule id to `RuleId` in `src/shared/types.ts`.
2. Implement it in `src/page/audit.ts`. Keep it fast: it runs on every visible element of real pages.
3. Write the message as what's wrong in one sentence, and the fix as what to change, with the Tailwind form when there is one.
4. Add the bug to `test/fixtures/bad.html`, make sure `good.html` still passes, and update the integration test.
5. Run it against two or three real RTL sites and report any false positives you saw in the pull request. A check that is right 95% of the time but noisy on real sites does more harm than good.
6. Add it to the table in the README.

## Changing the skill

- Keep `SKILL.md` short: it's loaded into every RTL conversation. Put details in `references/`.
- State rules as instructions an agent can follow ("Use `ms-4`"), not as background.
- Only add claims you've checked. If browsers disagree, say so.

## Pull requests

- For anything bigger than a small fix, open an issue first so we can agree on the approach.
- Comment on the issue you're taking so nobody duplicates the work.
- Run `npm run check` before opening the pull request.

## Using AI tools

You're welcome to use them. You must understand every line you submit and be able to answer review questions about it. Pull requests that are clearly unreviewed generated output will be closed.

## Releasing (maintainers)

1. Update the version in `package.json` and `plugins/rtl-ready/.claude-plugin/plugin.json`, and the heading in `CHANGELOG.md`.
2. Commit, tag `vX.Y.Z`, push the tag, and publish a GitHub release. The release workflow publishes to npm with provenance.
