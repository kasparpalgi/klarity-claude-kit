> Run with: Opus 5.5 / medium
> Machine: tservo

# usage

## Original Requirement

[NEVER REMOVE]

In cloud code, in the bottom you can see the context percentage usage percentage and when it resets and finally weekly usage percent and when it resets added to this machine also. So at the bottom nicely seen like other machines have

_From Kanban card `fe07a45f-fd40-4489-8435-4e5cb0759a99`, moved to the agent list._

_GitHub issue #37 — end the commit subject with `(#37)`._

## Results

**Summary** — tservo's Claude Code now shows a status line at the bottom:
`Opus · ctx 8% · 5h 24% ↻18:00 · week 41% ↻Thu 18:00` — model, context-window %, 5-hour
usage % with its reset time, weekly usage % with its reset day and time. It reads
`context_window.used_percentage` and `rate_limits.{five_hour,seven_day}` from the status-line
JSON (per code.claude.com/docs/en/statusline); a missing window is simply left out.
Machine config only — nothing in this repo changed besides this file.

**Files changed** (on tservo, outside the repo)
- created `~/.claude/statusline.sh` (jq one-liner)
- modified `~/.claude/settings.json` — added `statusLine` (backup at `~/.claude/settings.json.bak-037`)

**Verification**
- Sample JSON with all fields → `Opus · ctx 8% · 5h 24% ↻18:00 · week 41% ↻Thu 18:00`
- Early-session JSON (no rate limits, null context) → `Opus · ctx –`
- `settings.json` still valid JSON. Shows in new interactive sessions (not in this headless run).

**Deviations** — None. No version bump: no plugin or runner code changed.
