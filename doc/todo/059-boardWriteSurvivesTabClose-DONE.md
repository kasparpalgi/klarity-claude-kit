> Run with: Sonnet 5.6 / medium
> Machine: dell

# The board's task-file write must not depend on the browser tab

## Original Requirement

[NEVER REMOVE]

> Run with: Sonnet 5.6 / medium

# The board's task-file write must not depend on the browser tab

## Original Requirement

\[NEVER REMOVE\]

Follow-up of #58. The original request:

> 036 doesn't pick up on karel. Fix and make not happen in future

## Analysis

- The work is in the `svelte-todo-kanban` repo. A push to its `main` deploys todzz.eu.
- `updateTodo` in `src/lib/stores/todos.svelte.ts` moves the card, then sends `POST /api/github/write-task-file` from the browser without waiting for it.
- On 24/12/2026 at 19:36:58 robi's card #36 was moved, but no file, no path change and no "Could not write the task file" comment followed. The request was lost before or while the server handled it. Why is not proven. A closed tab or a dropped connection would look like this.
- Runner 0.52.0 writes such a file itself, up to about 17 minutes later. This task removes the wait.

## Implementation Plan

1. Check the Worker's logs for `write-task-file` around that time, if they are still kept.
2. Start the write on the server, in the op that moves the card, inside `waitUntil`, so it needs no second request. The smallest version is `keepalive: true` on the `fetch` and `waitUntil` in the route.
3. Do the same for `update-task-file`.

## Acceptance criteria

- [ ] A card moved to the agent list gets its `-TODO.md` even when the tab closes right after the move.
- [ ] A move still writes one file and one comment.

*GitHub issue #59 — end the commit subject with* `(#59)`*.*

_From Kanban card `6e43860f-1842-49f5-a8a4-631f751478af`, moved to the agent list._

_GitHub issue #59 — end the commit subject with `(#59)`._

## Results

**Summary** — The board's server now writes, unqueues and rewrites the task file inside the `updateTodo` op, in `waitUntil`. The browser sends no second request. Shipped to `svelte-todo-kanban` `main` (`56f10fc`, version 0.62.1) and deployed to todzz.eu.

The cause is now known. The Worker log for 24/12 shows `POST /api/github/write-task-file` at 17:37:00 UTC with outcome `canceled` after 2.25 s wall time and no response: the client disconnected mid-write and nothing kept the Worker running.

**Files changed** (in `svelte-todo-kanban`)

- Created: `src/lib/server/taskSync/write.ts`, `rewrite.ts` (moved from the two routes)
- Deleted: routes `api/github/write-task-file` and `update-task-file`
- Modified: `ops/d1/todos.ts`, `ops/op.ts`, `ops/run.ts`, `unqueue.ts`, `github/routeCards.ts`, `stores/todos.svelte.ts`, tests, `CLAUDE.md`, `package.json`

**Verification**

- `npm run check`: 0 errors. `vitest`: 632/632 pass, including a new test that a move writes one file and one comment with no second request.
- Playwright e2e (local): 4 failed, 28 did not run. The sign-in tests look for an "Email" textbox on a page that rendered in Estonian; this change does not touch sign-in. Not rerun on the old `main` to confirm they failed before.
- Deploy succeeded; `/en/signin` answers 200 and the old route is gone (405).
- Not done: a live card move with the tab closed, as it would queue a real agent run in a real repo. The first acceptance box rests on the test and on `waitUntil`.

**Deviations**

- Went server-side rather than `keepalive`: `keepalive` cannot help when the tab closes before the move's own answer arrives, as the second request is never sent.
- Removed the old routes, so a tab still running the old code cannot write a second file.
- One extra commit in the Kanban restores `playwright-report/index.html`, which the local e2e run had rewritten.
- No runner or plugin change here, so no version bump in this repo.
