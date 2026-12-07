#!/usr/bin/env node
import { readFileSync } from 'node:fs'
import { parseArgs } from 'node:util'
import { init } from './node/init.js'
import { countBySeverity, formatJson, formatText } from './node/report.js'
import { audit, BrowserNotFoundError, DEFAULT_VIEWPORT } from './node/run.js'

const { version } = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')) as { version: string }

const HELP = `rtl-ready ${version}

Usage
  rtl-ready audit <url...> [options]   Find RTL bugs on live pages
  rtl-ready init [options]             Add the RTL skill to this project

Audit options
  --force-rtl          Set dir="rtl" before auditing (preview an LTR site in RTL)
  --mobile             Use a 390×844 phone viewport
  --viewport <WxH>     Viewport size, default ${DEFAULT_VIEWPORT.width}x${DEFAULT_VIEWPORT.height}
  --ignore <selector>  Skip matching elements (repeatable); data-rtl-ignore also works
  --wait <ms>          Extra wait after load, for animations or late content
  --timeout <ms>       Page load timeout, default 30000
  --max <n>            Most findings shown per rule, default 10
  --screenshot <dir>   Save a full-page screenshot of each audited page
  --json               Print JSON (for agents and CI)
  --strict             Exit with code 1 on warnings too

Init options (default: --claude)
  --claude             Copy the skill to .claude/skills/rtl-ready (Claude Code)
  --agents             Add an RTL section to AGENTS.md (Codex, Cursor, others)
  --cursor             Write .cursor/rules/rtl-ready.mdc
  --force              Overwrite existing files

Exit codes: 0 no errors, 1 problems found, 2 the audit could not run.
`

function fail(message: string): never {
  process.stderr.write(`rtl-ready: ${message}\n`)
  process.exit(2)
}

function parseViewport(value: string): { width: number; height: number } {
  const m = value.match(/^(\d{2,5})x(\d{2,5})$/i)
  if (!m) fail(`--viewport must look like 1280x800, got "${value}"`)
  return { width: Number(m[1]), height: Number(m[2]) }
}

function parseNumber(name: string, value: string | undefined): number | undefined {
  if (value === undefined) return undefined
  const n = Number(value)
  if (!Number.isFinite(n) || n < 0) fail(`--${name} must be a positive number, got "${value}"`)
  return n
}

function normalizeUrl(input: string): string {
  if (/^[a-z][a-z0-9+.-]*:/i.test(input)) return input
  if (/^(localhost|127\.|\[::1\])/.test(input)) return `http://${input}`
  return `https://${input}`
}

async function main(argv: string[]): Promise<number> {
  const [command, ...rest] = argv
  if (!command || command === '--help' || command === '-h' || command === 'help') {
    process.stdout.write(HELP)
    return 0
  }
  if (command === '--version' || command === '-v') {
    process.stdout.write(`${version}\n`)
    return 0
  }

  if (command === 'audit') {
    const { values, positionals } = parseArgs({
      args: rest,
      allowPositionals: true,
      options: {
        'force-rtl': { type: 'boolean', default: false },
        mobile: { type: 'boolean', default: false },
        viewport: { type: 'string' },
        ignore: { type: 'string', multiple: true, default: [] },
        wait: { type: 'string' },
        timeout: { type: 'string' },
        max: { type: 'string' },
        screenshot: { type: 'string' },
        json: { type: 'boolean', default: false },
        strict: { type: 'boolean', default: false },
      },
    })
    if (positionals.length === 0) fail('give at least one URL, e.g. rtl-ready audit http://localhost:3000')
    const viewport = values.viewport
      ? parseViewport(values.viewport)
      : values.mobile
        ? { width: 390, height: 844 }
        : DEFAULT_VIEWPORT
    const reports = await audit(positionals.map(normalizeUrl), {
      forceRtl: values['force-rtl'],
      ignore: values.ignore,
      viewport,
      wait: parseNumber('wait', values.wait),
      timeout: parseNumber('timeout', values.timeout),
      maxPerRule: parseNumber('max', values.max),
      screenshotDir: values.screenshot,
    })
    process.stdout.write(values.json ? formatJson(reports) + '\n' : formatText(reports))
    const { errors, warnings } = countBySeverity(reports)
    return errors > 0 || (values.strict && warnings > 0) ? 1 : 0
  }

  if (command === 'init') {
    const { values } = parseArgs({
      args: rest,
      options: {
        claude: { type: 'boolean', default: false },
        agents: { type: 'boolean', default: false },
        cursor: { type: 'boolean', default: false },
        force: { type: 'boolean', default: false },
      },
    })
    const none = !values.claude && !values.agents && !values.cursor
    const done = await init({
      cwd: process.cwd(),
      claude: values.claude || none,
      agents: values.agents,
      cursor: values.cursor,
      force: values.force,
    })
    process.stdout.write(done.map((d) => `  ${d}`).join('\n') + '\n')
    process.stdout.write('\nAsk your agent to build or fix RTL UI; check the result with: npx rtl-ready audit <url>\n')
    return 0
  }

  fail(`unknown command "${command}". Run rtl-ready --help.`)
}

main(process.argv.slice(2)).then(
  (code) => process.exit(code),
  (error: unknown) => {
    if (error instanceof BrowserNotFoundError) fail(error.message)
    const message = error instanceof Error ? error.message : String(error)
    fail(message.split('\n').slice(0, 3).join('\n'))
  },
)
