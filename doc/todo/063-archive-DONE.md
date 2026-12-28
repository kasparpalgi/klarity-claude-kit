> Run with: Opus 5.6 / high
> Machine: dell

# Archive

## Original Requirement

[NEVER REMOVE]

Remember always on all repos or into runner or somehow: Once done move older todo tasks away to /todo/archive folder and keep in todo folder just last 20-25 items so once 26 move so we have only 20. When 20-25 then do nothing.

_From Kanban card `2485ae0f-b634-480e-b64c-b34e57decffc`, moved to the agent list._

_GitHub issue #63 — end the commit subject with `(#63)`._

## Results

**Summary** — The runner now does this in every repo it watches. When a new commit brings a
task folder to 26 finished (`-DONE.md`) files, the ones that finished first move to
`archive/` in the same folder, 20 stay, and the move is pushed as one commit. At 25 or fewer
nothing happens. Each machine moves its own session logs along.

- Only `-DONE` files count and move. `-TODO`, drafts and `-BLOCKED` are open work and stay, so
  a folder with many of those still shows more than 25 files (this repo has 12 blocked).
- "Newest" means finished last by git, not the highest number, so an old card that ran again
  today is not archived at once.
- A `-DONE` file stays if a `-TODO` or draft of the same name is beside it, because it is what
  keeps that task from running again. One also stays if the archive already has its name.
- The checks that ask "was this already done?" (PR reviews, rework rounds, Gitea cards) read
  the archive too, so nothing is filed or run twice.

The first clean-up happens by itself once each runner restarts on this version.

**Files changed**

- created: `runner/src/archive.js`, `runner/test/archive.test.js`,
  `doc/todo/065-cardLinkToArchivedTask.md`
- modified: `runner/src/run.js`, `runner/src/pr.js`, `runner/src/rework.js`,
  `runner/src/hosted.js`, `runner/README.md`, `runner/package.json` (0.52.1 → 0.53.0)

**Verification**

- `npm test`: 363 pass, 0 fail, including two runners archiving the same repo at once
- `claude plugin validate ./plugins/dev-kit`: passed
- The final code on throwaway copies of two real repos, with a local folder as origin:
  ezysmart-web 155 → 20 finished files, svelte-hasura-boilerplate 78 → 21 (`047` has a leftover
  `-TODO`). The list of pending tasks was the same before and after, and a second pass did
  nothing. An earlier build, before `063.1-…` names counted, also gave 20 on tektok-app (227),
  svelte-todo-kanban (79), job (57) and this repo (44).
- Not checked: the move on the live repos, which starts after this push.

**Deviations** — None

**Next**

1. `065-cardLinkToArchivedTask.md` (run this next) — the file link on an old card opens a 404
   once its file is archived. The fix is in the Kanban app. Needs nothing first.
