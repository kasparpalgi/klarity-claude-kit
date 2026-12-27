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
