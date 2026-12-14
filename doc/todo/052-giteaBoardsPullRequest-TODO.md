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
