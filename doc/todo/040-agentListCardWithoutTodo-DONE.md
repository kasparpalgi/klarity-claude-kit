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

## Results

**Summary**

1. **Why 060 and 070 never got a `-TODO` file.** Two separate causes:
   - **060**: its card comment reads `Could not write the task file …: GitHub API error (422): Reference cannot be updated`. The Kanban's `commitTree` retried a raced ref update only on "not a fast forward". Fixed in svelte-todo-kanban `86762da`: it now also retries on "Reference cannot be updated" (v0.53.2, with a test).
   - **070**: the Kanban did write it (`Task file ready: …070-londonManchesterPages-TODO.md`), and karel started it at 14:04. Then the commit disappeared from origin. tekdok-landing's `.github/workflows/vercel-dummy-commit.yml` runs on every push whose author is not `tektok@e-stonia.co.uk `. Because that address has a trailing space, it matches nobody, so the job runs after every push. It makes a fixup commit, rebases `HEAD~2` and runs `git push -f`. Any commit that lands while that job runs (about 10 s) is erased by the force push. That is what removed 070's `-TODO` commit. It can just as easily erase a runner's `-DONE` push or the Kanban's next write.
2. **Making it visible.** The runner now finds these cards itself. New `runner/src/stranded.js` runs on every tick. It sends the board each draft path in the repo (`NNN-slug.md`), plus the `-TODO` path that draft would become. A card in the agent list that points at either path gets one ntfy note, `Runner ⚠ card not queued … Move it out and back to queue it`. The note goes out only after the card is seen on two ticks in a row, so a write still in progress does not trigger it. The "already notified" flag is kept in `state.json`, so a restart does not send it again.

At the time of this run, tekdok-landing has **no** `-TODO` file on origin. The cards in TODO that point at a draft are **011, 060 and 070**.

**Needs a human (tekdok-landing, not changed here)**

- Fix or remove `vercel-dummy-commit.yml`: remove the trailing space from the email, and do not force-push. Until then, commits can keep vanishing.
- Move cards 011, 060 and 070 out of TODO and back to queue them.

**Files changed**

- Created: `runner/src/stranded.js`, `runner/test/stranded.test.js`
- Modified: `runner/src/run.js`, `runner/src/state.js` (`once`), `runner/README.md` (new ntfy title and file row), `runner/package.json` (0.40.7 → 0.41.0)
- Other repo: svelte-todo-kanban `src/lib/server/taskdir.ts` and its test, `package.json` (0.53.2)

**Verification**

- Runner `npm test`: 273/273 pass.
- svelte-todo-kanban: `npm run check` clean and vitest 691/691 pass. The e2e step failed at its login setup step (`auth.setup.ts`), which my change does not touch.

**Deviations**

The plan offered "or be re-queued by the server". I chose the ntfy note instead: the runner cannot rewrite a card's file through the API, and moving the card out and back already re-runs the Kanban's write.
