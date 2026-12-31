> Run with: Opus 5.6 / medium

# Why dell servo doesn't pick

## Original Requirement

[NEVER REMOVE]

doesn't pick supilinn-race 002

_From Kanban card `c11b6694-98fe-497b-8eb4-42c6f287343f`, moved to the agent list._

_GitHub issue #67 — end the commit subject with `(#67)`._

## Results

**Summary** — dell was not out of quota. The task text of supilinn-race 001 says "uncommitted
when usage limit reached". The runner reads the pane for Claude's own limit message, and the
pane shows the task text too, so when 001 finished at 20:37 (plan 7% used) it took that sentence
for a real limit and set the fixed 5-hour wait, until 01:37. During that wait dell claims nothing
in any repo, so it skipped supilinn-race 002 and this task as well. Now a limit or lost login seen
only in the pane counts only if a fresh `/usage` agrees (plan at least 90% used; for a login, no
report). The CLI's own API error in the transcript is trusted as before.
**Files changed** — modified in `plugins/dev-kit/runner/`: `src/usage.js` (`limitHit`),
`src/headroom.js` (`maxAge`), `src/run.js`, `test/usage.test.js`, `README.md`, `package.json` (0.55.1)
**Verification** — `npm test`: 355 pass, 0 fail. Replay of the real 001 log: old code waits until
01/01/2027 01:37:40, new code sees no limit (`/usage` 11%).
**Deviations** — dell's false wait in `~/.kanban-runner/state.json` is cleared by hand after this
push; not before, or the runner would have started a second copy of this task.
