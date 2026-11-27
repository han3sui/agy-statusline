---
name: agy-statusline
description: >-
  Install, configure, customize, or troubleshoot the Antigravity CLI (agy)
  custom bottom statusLine displaying active model, remaining quota with reset
  countdown, context usage bar, git branch, and agent state. Use this skill
  whenever the user asks to enable, set up, modify, debug, or enhance the agy
  CLI status line / footer bar.
---

# Antigravity CLI (`agy`) Custom StatusLine

This skill manages the bundled `agy` bottom status line script across Windows, macOS, and Linux.

## Bundled Scripts

- Status line renderer: [statusline.mjs](./scripts/statusline.mjs)
- Cross-platform configurator: [setup.mjs](./scripts/setup.mjs)

## Quick Activation (Cross-Platform)

Run the bundled setup script to write the `statusLine` block into `~/.gemini/antigravity-cli/settings.json` using the installed plugin's exact script path:

```bash
node ~/.gemini/config/plugins/agy-statusline/skills/agy-statusline/scripts/setup.mjs
```

Supported flags for `setup.mjs`:
- `--stack`: Display the custom status line below the built-in status line (`stack_with_default: true`).
- `--disable`: Save the command but keep `enabled: false`.
- `--uninstall`: Remove the `statusLine` entry from `settings.json`.

## Design & Platform Constraints

1. **Shell invocation**: `agy` executes `statusLine.command` via `cmd /c` on Windows and `sh -c` on Unix. Only a **leading** `~` in `command` is expanded by `agy`, not a `~` inside arguments; therefore `setup.mjs` writes an explicit absolute path (forward slashes, quoted if it contains spaces).
2. **Runtime choice**: Zero-dependency Node.js (`.mjs`) ensures fast startup (~65ms), native UTF-8 stdout on Windows, and direct inline customization.
3. **Resilience**: `agy` throttles runs to once every 300ms, kills runs taking longer than 5s, and auto-disables the status line after 30 consecutive failures. Always wrap `main()` in `try/catch` and exit `0`.
4. **Fast Git branch lookup**: Reads `.git/HEAD` directly (supporting standard repos and worktrees) instead of spawning `git`.

## Layout & Color Rules

- **Palette**: Standard 16-color ANSI codes only (safe across light and dark terminal themes).
- **Responsive width** (`terminal_width`):
  - Normal (`>= 76` cols): Two-line bordered layout (`╭─` / `╰─`).
  - Narrow (`< 76` cols): Compact two-line layout hiding secondary fields.
- **Line 1**: Agent state (`agent_state`), model & effort (`model`), execution mode (`cycle_mode`), Vim mode (`vim.mode`), workspace folder + Git branch (`workspace` / `vcs`), and `plan_tier`.
- **Line 2**:
  - **Context (`context_window`)**: 10-segment bar (`█ ▓ ▒ ░ ·`) + percentage + `(used/window)`; cyan `<60%`, yellow `60-84%`, red `>=85%`.
  - **Quota (`quota`)**: Filters out `disabled` buckets, matches buckets to the active `model` group (Gemini vs. third-party `3p`/Claude/GPT, falling back to all buckets if none match), orders short-window quotas (`5h`/hourly) before `daily` and `weekly` (tie-breaking by lowest `remaining_fraction`), shows remaining percentage/amount + reset countdown (`reset_in_seconds` or `reset_time`); green `>50%`, yellow `21-50%`, red `<=20%`. Single-bucket view includes a 6-segment bar.
  - **Optional extras** (shown only when active/non-zero): `cost.total_usd`, `subagents`, `task_count` (`bg:`), `artifact_count` (`art:`), and `sandbox.enabled`.

## Verification After Edits

Test the renderer directly with a sample JSON payload on stdin:

```bash
echo '{"model":{"display_name":"Gemini 4 Neon (High)"},"context_window":{"context_window_size":1048576,"used_percentage":18.4},"quota":{"gemini-weekly":{"remaining_fraction":0.93,"reset_in_seconds":560580}},"agent_state":"idle","cycle_mode":"auto","terminal_width":110}' | node ~/.gemini/config/plugins/agy-statusline/skills/agy-statusline/scripts/statusline.mjs
```

## TUI Commands

- `/statusline on` / `/statusline off`: Enable or temporarily disable the custom status line.
- `/statusline delete`: Remove the custom status line configuration.
