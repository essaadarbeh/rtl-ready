import { cp, mkdir, readFile, stat, writeFile } from 'node:fs/promises'
import { dirname, join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'

export interface InitOptions {
  cwd: string
  claude: boolean
  agents: boolean
  cursor: boolean
  force: boolean
}

const SKILL_DIR = fileURLToPath(new URL('../plugins/rtl-ready/skills/rtl-ready', import.meta.url))
const AGENTS_START = '<!-- rtl-ready:start -->'
const AGENTS_END = '<!-- rtl-ready:end -->'

async function exists(path: string): Promise<boolean> {
  try {
    await stat(path)
    return true
  } catch {
    return false
  }
}

/** The SKILL.md body without its frontmatter. */
async function skillBody(): Promise<string> {
  const raw = await readFile(join(SKILL_DIR, 'SKILL.md'), 'utf8')
  return raw.replace(/^---[\s\S]*?---\s*/, '').trim()
}

export async function init(options: InitOptions): Promise<string[]> {
  const done: string[] = []
  const { cwd } = options

  if (options.claude) {
    const target = join(cwd, '.claude', 'skills', 'rtl-ready')
    if ((await exists(target)) && !options.force) {
      done.push(`skip  ${relative(cwd, target)} already exists (use --force to overwrite)`)
    } else {
      await mkdir(dirname(target), { recursive: true })
      await cp(SKILL_DIR, target, { recursive: true, force: true })
      done.push(`write ${relative(cwd, target)}/ (Claude Code skill)`)
    }
  }

  if (options.agents) {
    const file = join(cwd, 'AGENTS.md')
    const block = [
      AGENTS_START,
      '## Right-to-left (RTL) UI',
      '',
      (await skillBody()).replace(/^# .*\n+/, ''),
      '',
      'Full reference: https://github.com/essaadarbeh/rtl-ready/tree/main/plugins/rtl-ready/skills/rtl-ready/references',
      AGENTS_END,
    ].join('\n')
    const current = (await exists(file)) ? await readFile(file, 'utf8') : ''
    const pattern = new RegExp(`${AGENTS_START}[\\s\\S]*?${AGENTS_END}`)
    const next = pattern.test(current)
      ? current.replace(pattern, block)
      : (current.trimEnd() ? current.trimEnd() + '\n\n' : '') + block + '\n'
    await writeFile(file, next)
    done.push(`write AGENTS.md (RTL section, for Codex, Cursor and other agents)`)
  }

  if (options.cursor) {
    const file = join(cwd, '.cursor', 'rules', 'rtl-ready.mdc')
    if ((await exists(file)) && !options.force) {
      done.push(`skip  ${relative(cwd, file)} already exists (use --force to overwrite)`)
    } else {
      await mkdir(dirname(file), { recursive: true })
      const header = [
        '---',
        'description: Rules for right-to-left (Arabic, Hebrew, Persian, Urdu) UI. Use when building or fixing RTL or bilingual layouts.',
        'alwaysApply: false',
        '---',
        '',
      ].join('\n')
      await writeFile(file, header + (await skillBody()) + '\n')
      done.push(`write ${relative(cwd, file)} (Cursor rule)`)
    }
  }

  return done
}
