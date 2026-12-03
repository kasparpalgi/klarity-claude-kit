> Run with: Opus 5.5 / medium

# A card in the agent list with no -TODO file says so

## Original Requirement

[NEVER REMOVE]

> Run with: Sonnet 5.5 / medium

# A card in the agent list with no -TODO file says so

## Original Requirement

\[NEVER REMOVE\]

From #39 (TekDok cards that "didn't pick up"). On 2026-12-03 tekdok-landing's cards 060 (`doc/todo/060-marketingAgentWorkflow.md`) and 070 (`070-londonManchesterPages.md`) sat in the TODO (agent) list while the repo held only their suffixless drafts: no `from Kanban` commit was ever made for them, so no runner could see them. 070's card even names `070-londonManchesterPages-TODO.md`, which never existed on origin. The write is fire-and-forget from the browser (`todos.svelte.ts` → `/api/github/write-task-file`), so a failure shows only as a card comment.

1. Find out why: the card comments on those two cards ("Could not write the task file …") or the Worker's logs. Fix the cause in svelte-todo-kanban if it is there.
2. Make the state loud: the runner's tick already reads the board (`reconcileCards`). A card in the agent list whose `task_file_path` is a draft or a missing `-TODO` should get one ntfy (once per card) saying "move it out and back to queue it", or be re-queued by the server.

*GitHub issue #40 — end the commit subject with* `(#40)`*.*

_From Kanban card `0f1b45a0-bf66-4924-ab98-2f4a27923087`, moved to the agent list._

_GitHub issue #40 — end the commit subject with `(#40)`._
