import type { AuditReport, RuleId } from '../shared/types.js'

const useColor = process.stdout.isTTY && !process.env.NO_COLOR
const paint = (code: string) => (s: string) => (useColor ? `\x1b[${code}m${s}\x1b[0m` : s)
const red = paint('31')
const yellow = paint('33')
const green = paint('32')
const dim = paint('2')
const bold = paint('1')

export function countBySeverity(reports: AuditReport[]): { errors: number; warnings: number } {
  let errors = 0
  let warnings = 0
  for (const r of reports) {
    errors += r.totals.errors
    warnings += r.totals.warnings
  }
  return { errors, warnings }
}

/** Human-readable report for the terminal. */
export function formatText(reports: AuditReport[]): string {
  const lines: string[] = []
  for (const report of reports) {
    const { width, height } = report.viewport
    const meta = [
      report.direction.toUpperCase() + (report.forcedRtl ? ' (forced)' : ''),
      `lang=${report.lang ?? 'none'}`,
      `${width}×${height}`,
      `${report.elementsChecked} elements`,
    ].join(' · ')
    lines.push('', `${bold('rtl-ready')} ${report.url}`, dim(meta))

    if (report.direction === 'ltr' && !report.forcedRtl && report.rtlShare < 0.1) {
      lines.push(dim('This page is LTR. Physical-direction checks still ran; use --force-rtl to see it as an RTL page.'))
    }

    if (report.findings.length === 0) {
      lines.push('', green('✔ No RTL problems found.'))
      continue
    }

    const byRule = new Map<RuleId, AuditReport['findings']>()
    for (const f of report.findings) {
      const list = byRule.get(f.rule) ?? []
      list.push(f)
      byRule.set(f.rule, list)
    }
    for (const [rule, findings] of byRule) {
      const severity = findings[0]!.severity
      const extra = report.truncated[rule] ?? 0
      const icon = severity === 'error' ? red('✖') : yellow('▲')
      lines.push('', `${icon} ${bold(rule)} ${dim(`(${findings.length + extra})`)}`)
      for (const f of findings) {
        const mixed = f.severity !== severity ? ` ${f.severity === 'error' ? red('(error)') : yellow('(warning)')}` : ''
        lines.push(`  ${f.selector}  ${dim(JSON.stringify(f.snippet))}${mixed}`)
        lines.push(`    ${f.message}`)
        if (f.fix) lines.push(`    ${dim('fix:')} ${f.fix}`)
      }
      if (extra) lines.push(dim(`  …and ${extra} more (raise the limit with --max)`))
    }
  }

  const { errors, warnings } = countBySeverity(reports)
  const truncated = reports.reduce((n, r) => n + Object.values(r.truncated).reduce((a, b) => a + (b ?? 0), 0), 0)
  lines.push(
    '',
    `${errors ? red(`${errors} error${errors === 1 ? '' : 's'}`) : green('0 errors')}, ` +
      `${warnings ? yellow(`${warnings} warning${warnings === 1 ? '' : 's'}`) : '0 warnings'}` +
      (truncated ? dim(` (${truncated} not shown; use --max to see more)`) : ''),
    '',
  )
  return lines.join('\n')
}

/** Machine-readable report, for agents and CI. */
export function formatJson(reports: AuditReport[]): string {
  const { errors, warnings } = countBySeverity(reports)
  return JSON.stringify({ errors, warnings, reports }, null, 2)
}
