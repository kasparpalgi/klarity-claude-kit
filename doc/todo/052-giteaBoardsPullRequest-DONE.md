> Run with: Opus 5.5 / high

# Gitea boards: pull-request mode

## Original Requirement

[NEVER REMOVE]

> Run with: Opus 5.5 / high

# Gitea boards: pull-request mode

## Original Requirement

[NEVER REMOVE]

Follow-up of #50 (`doc/todo/050-giteaParity-DONE.md`). A board whose repo is
`host/owner/repo` (Gitea on the tailnet) now has every GitHub feature the runner can
bridge — issues, task files, unqueue, delete, comments, offboarding — except
pull-request mode. `pullRequests` repos go through `pr.js`, `worktree.js` and
`rework.js`, which all shell out to `gh`; for a hosted repo they would fail on every tick.

Do: list, open, read the reviews and CI of, and detect the merge of a pull request on
Gitea through its REST API (`src/gitea.js`), behind the same functions `pr.js` exports,
so the rest of the PR flow does not need to know the host. Horario itself pushes to
`main` today, so this is only needed once a Gitea repo is put in `pullRequests`.

## Acceptance criteria

- [ ] A hosted repo listed in `pullRequests` opens a Gitea PR for a finished task, and
      the runner sees it merged or closed.
- [ ] Review comments on the Gitea PR send the card back for rework as on GitHub.
- [ ] `npm test` passes; README _Gitea and other private hosts_ no longer says PR repos
      are GitHub-only.

_GitHub issue #52 — end the commit subject with `(#52)`._

_From Kanban card `f2e92a56-8fc7-4da3-bc37-956bcb6ea369`, moved to the agent list._

_GitHub issue #52 — end the commit subject with `(#52)`._

## Results

**Summary** — This was already complete in `d101e3e` ("feat(runner): pull-request mode on Gitea…
(#52)"; its notes are in `doc/todo/archive/052-giteaPullRequests-DONE.md`). This card asks for
the same work, so nothing new was built. Checked:
- `src/giteaPr.js` provides PR list, find, draft (`WIP: ` title), un-ready, comment, merged or
  closed, and reviews with their threads, all in `gh`'s shapes. `pr.js`, `worktree.js` and
  `rework.js` use it for a `host/owner/repo` entry.
- README _Gitea and other private hosts_ documents **Pull-request repos** and no longer says
  they are GitHub-only.
- Gitea (Chrome, `codenew/horario/pulls?state=all`): 398 closed PRs, 0 open. None is from a
  runner `todo/NNN-…` branch, so no runner PR has been opened there yet.

**Files changed** — this task file only (Results, rename).

**Verification** — `npm test`: 314 pass, 0 fail. This machine (karel) cannot resolve the
tailnet host, so the live check was made through the browser only.

**Acceptance criteria**
- [ ] A hosted repo in `pullRequests` opens a Gitea PR, and the runner sees it merged or
      closed. Covered by `test/giteaPr.test.js` (fake Gitea: list, draft, landed), but still
      not seen live. Gitea has no runner PR yet. It needs Horario in `pullRequests` on the Mac,
      the Mac's `tea` login or `gitea` token, and a Horario task that ends with code.
- [x] Review comments on the Gitea PR send the card back for rework.
      `giteaPr.test.js`: "review feedback comes back as threads rework.js can read".
- [x] `npm test` passes (314/314), and README _Gitea and other private hosts_ has the
      **Pull-request repos (#52)** paragraph.

**Deviations** — None. No code was needed.
