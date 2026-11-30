> Run with: Opus 5.5 / medium
> Machine: dell

# The Kanban's unqueue clears a runner's claim the runner never saw leave

## Original Requirement

[NEVER REMOVE]

> Run with: Sonnet 5 / medium

# The Kanban's unqueue clears a runner's claim the runner never saw leave

## Original Requirement

\[NEVER REMOVE\]

Follow-up of klarity-claude-kit#20. A runner now releases its claim on an Auto card (`releaseCard`) when it sees the card leave the agent list: mid-run (`run.js`) or when the worktree sweep puts the task's tree away (`sweep.js`). It cannot see a card leave when it holds neither a run nor a worktree for it — a failed run whose worktree already closed, say. Moving such a card to Backlog and back still writes `> Machine: <last claimer>` into the new `-TODO.md` (`ensureMachine`). The same happens when a person moves the card back before the runner's next poll.

In svelte-todo-kanban's `unqueue` (`src/lib/server/unqueue.ts`): when the `-TODO.md` it renames to a draft has no `> Machine:` line and the card's `agent_machine` is set, that value is a runner's claim, not a person's choice — clear it in the same step. Test the Backlog-and-back round trip there; keep the runner-side release as the second guard.

*GitHub issue #23 — end the commit subject with* `(#23)`*.*

_From Kanban card `1b5b5301-e231-4351-af3c-d8141ef601a9`, moved to the agent list._

_GitHub issue #23 — end the commit subject with `(#23)`._

## Results

**Summary** — In svelte-todo-kanban (`a0d3cf3`, v0.51.1), `unqueue` now reads the `-TODO.md` it turns back into a draft. If the file has no `> Machine:` line and the card has an `agent_machine`, that value was a runner's claim, so it is cleared in the same write that sets the draft path. When the card comes back to the agent list, `ensureMachine` then writes no machine line and any runner can take the task. A machine a person picked is in the file and stays. The runner-side `releaseCard` is unchanged and remains the second guard.

**Files changed** (svelte-todo-kanban)
- `src/lib/server/unqueue.ts`: `todoToDraft` reports whether the file pins a machine; `unqueue` clears an unpinned claim.
- `src/lib/server/github/routeCards.ts`: `setTaskPath` takes optional extra fields, written in the same step (Hasura: `UPDATE_TODOS`; D1: the same update).
- `src/lib/server/__tests__/unqueue.d1.test.ts`: tests the Backlog-and-back round trip (claim cleared → no `> Machine:` line) and that a picked machine is kept.
- `package.json` / `package-lock.json`: 0.51.0 → 0.51.1.
- Here: this task file only. No runner change, so no version bump.

**Verification** — svelte-todo-kanban: `npm run check` 0 errors; `npm test` 714 passed, 21 skipped (80 files); the unqueue test file passes 3 of 3. Pushed to `main`, which deploys production.

**Deviations** — None. I ran `npm install` to repair the local `node_modules` (`@sveltejs/adapter-vercel` was missing) and reverted the lockfile churn it caused.
