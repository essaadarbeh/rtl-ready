# Changelog

## 0.1.1

- `unisolated-ltr`: no longer flags a number that follows a Latin word ("iPhone 15", "SAR 120", "iPhone 15 Pro"), which displays correctly; only Latin text that starts with a number ("256 GB", "10:30 AM") is reported. The skill and docs no longer claim "iPhone 15" reorders.
- Skill: spacing next to `dir="ltr"` and `<bdi>` elements (logical margins on them follow their own direction).

## 0.1.0

First release.

- Agent skill with RTL rules and five references (CSS and Tailwind, text and bidi, icons and motion, typography, frameworks).
- Claude Code plugin with the skill and an `/rtl-ready:audit` command.
- `rtl-ready audit`: 11 checks run in a headless browser, with text and JSON output and CI exit codes.
- `rtl-ready init`: installs the skill for Claude Code, AGENTS.md or Cursor.
