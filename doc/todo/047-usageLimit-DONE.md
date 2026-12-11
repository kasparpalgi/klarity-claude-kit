> Run with: Opus 5.5 / xhigh

# usage limit

## Original Requirement

[NEVER REMOVE]

⏳ Waiting on dell since 23:11 · Opus 5.5 / medium · attempt 1 · usage limit, back 12/12/2026, 00:11 EET

why it picked machine where usage limit reached? shall pick sote machine with more usage

_From Kanban card `c0236afc-8ca3-4bff-b969-552a360663b0`, moved to the agent list._

_GitHub issue #47 — end the commit subject with `(#47)`._

## Results

**Why it picked a machine at its limit.** A runner only learned about its usage limit by
hitting it. The code said so itself: "There is no API to ask how much session is left ahead
of time" (`usage.js`). Before a claim, dell knew nothing about its plan. The only check was
the cooldown a previous run had set. If dell's window had been used up by other sessions on
that account, or was nearly spent, it claimed the free card, opened a pane and hit the wall on
attempt 1. Claims are first come, first served, so any free runner wins an Auto card whatever
its usage. A machine without `handOver` then holds the card until its reset (`⏳ Waiting on dell`).

**Summary** — The runner now checks its own plan before it takes a task. `claude -p /usage
--output-format stream-json --verbose` takes about 2–5 seconds, spends no tokens
(`num_turns: 0`, `$0`), and returns the plan's meters as `usage_report` (Agent SDK
`SDKUsageReport`). Tried on this Mac: 73% of the session window, 49% of the week. New
`src/headroom.js`:

- **The runner with more room gets the Auto card.** Below 50% used, a runner claims at once.
  Above 50%, it waits one minute per 10 points before claiming, counted from the task file's
  last commit so every runner counts from the same moment: 60% waits 1 min, 90% waits 4,
  100% waits 5 at most. A fresher runner therefore claims first. If nobody else is free, the
  fuller one still takes the task. Tasks addressed to a machine never wait.
- **A spent plan stops the run before it starts.** If a plan-wide meter reads 100% and no
  usage credits continue past it, the runner starts nothing. It sets the same cooldown a
  mid-run wall sets (until a minute past that meter's reset), so `handOver` and the
  `⏳ Waiting` cards work as before.
- `--check` prints `plan: 73% used`.
- If there is no report (API key, older CLI, token without `user:profile`), the reading is
  unknown and the runner claims as before. The probe runs at most once a minute, from the
  temp folder, with no MCP servers and no saved session, so the runner's transcript lookup
  never picks it up.

**Files changed**

- created `plugins/dev-kit/runner/src/headroom.js`, `plugins/dev-kit/runner/test/headroom.test.js`
- modified `plugins/dev-kit/runner/src/run.js` (wait before claiming an Auto task, the
  pre-run wall check, `--check` line), `src/usage.js` (header comment),
  `runner/README.md` (Usage limits, module table), `runner/package.json` 0.42.0 → 0.43.0

**Verification**

- `npm test`: 286/286 pass (8 new in `headroom.test.js`; the smoke test runs the new
  pre-run check against its fake `claude`, which reads as unknown)
- A real `headroom()` on this Mac returned `{ used: 0.76, wall: null }` in 4.9 s
- `claude plugin validate ./plugins/dev-kit`: passed
- prettier: the touched files are clean

**Deviations**

- `usage_report` is marked experimental in the SDK docs. If its shape changes, the reading
  becomes unknown and the runner behaves as before (no crash, no false wall).
- A wall hit mid-run is still caught only from the CLI's own message, as before.
- dell's config can't be read from here. If its `handOver` is off, a wall that slips past the
  check still keeps dell's card waiting on dell; turning it on there makes the card move.
