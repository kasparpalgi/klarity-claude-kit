> Run with: Opus 5.5 / medium
> Machine: dell

# Karel doesn't pick

## Original Requirement

[NEVER REMOVE]

Make it pick food repo todo

_From Kanban card `9de69b8d-8f9f-4c6e-a55b-8615b4bc29a5`, moved to the agent list._

_GitHub issue #54 — end the commit subject with `(#54)`._

## Results

**Summary** — Investigated; no runner bug, a person has to log in. The food-recipes task
`025-fixes-TODO.md` (pushed 19:10) says `> Machine: windows`. Karel's `npm run check`
lists it as `[→ windows, not this machine]`, so Karel is right to skip it. The windows
runner (WSL, hostname `karel2`, probably the "Karel" in this card) does see it as pending,
but it has been stopped since 19:01. That is when tektok-app 601 ended with
`Claude login expired on windows as win`. Since then its log says every minute:
`⏳ waiting out Claude login expired on windows as win, run /login there until 19:31`.
`handOver` is not set in windows' `config.json`, so it keeps its tasks instead of putting
them back on Auto for karel or dell.

**What a person needs to do** (one of these):
1. On windows, in WSL as user `win`: run `claude`, then `/login`. The runner picks up
   025 on its next tick after the cooldown.
2. To have Karel run it instead: on the board, change card #25's machine to karel (or
   Auto).
3. Optional, so this does not happen again: add `"handOver": true` to windows'
   `config.json`. A walled or logged-out windows then gives its cards to a free runner.

Side note: karel's systemd journal has written nothing since the disk-full errors on
Nov 23 (ENOSPC), so karel's runner logs are not being saved. The disk now has 84G free.
Restarting journald (`sudo systemctl restart systemd-journald`) should bring the logs back.

**Files changed** — this task file only.
**Verification** — no code changed. I checked with `run.js --check` on karel and on
windows, and read windows' runner journal over ssh.
**Deviations** — None. I did not edit another repo's task file or the board card myself.
