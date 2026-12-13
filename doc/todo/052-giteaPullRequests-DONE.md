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

## Results

Built early, in the same session as #50, after the user's report: _"Added to 'Horario app' board
card 'Plan wayland/x11' and it didn't add issue number … Then moved it to TODO and nothing
happened. In Gitea I can't see any issues."_ Two causes:

- **No issue number**: the Mac had no Gitea token, so it filed no issues.
- **"Nothing happened"**: Horario's Gitea protects `main`. Direct pushes are off, and changes go through a PR with the `CI / ci-ok` check. The runner logged `push refused` every tick and did not say why.

The user chose PR mode plus a `doc/todo` exemption.

**Summary**
- **Gitea**: the `main` protection rule's _Unprotected file patterns_ is now `doc/todo/**`. Nothing else in the rule changed. The task file pushed on the next tick, and `001-planWaylandX11` started.
- **`src/giteaPr.js`**: provides PR list, find, draft (a `WIP: ` title), un-ready, comment, issue/PR landed, and reviews with their threads, all in the shapes `gh` returns. `pr.js` (`prs`, `waiting`), `worktree.js` (`shipBranch`) and `rework.js` (`feedback`) use it for a hosted repo. On Gitea the review and rework tasks tell the agent to use `tea` and to stop at ready, because a person merges. No "green but not merged" task is filed there.
- **Token**: `gitea.js` falls back to the `tea` login for the host. One `tea login add` therefore serves the runner and Horario's own skills (`tea api --login …`).
- **`push refused`** now carries git's reason, for example `(… protected branch main)`.

**Files changed**
- created `runner/src/giteaPr.js`, `runner/test/giteaPr.test.js`
- modified `src/gitea.js`, `src/pr.js`, `src/worktree.js`, `src/rework.js`, `src/hosted.js`, `src/hostedFiles.js`, `test/hosted.test.js`, `test/hostedFiles.test.js`, `README.md`, `config.example.json`, `package.json` 0.45.0 → 0.46.0

**Verification** — `npm test` passes 314/314. The new tests cover the fake-Gitea PR list and draft flow, reviews read back by `rework.asks()`, the tea config fallback, and a refused push that reports its reason. It has not yet been checked against the real Gitea: the Mac has no token.

**Acceptance criteria**
- [ ] A hosted repo in `pullRequests` opens a Gitea PR for a finished task, and the runner sees it merged or closed. The code and tests are done, but nothing is verified live until the Mac has a token and `001-planWaylandX11` or a later task ends with code.
- [x] Review comments on the Gitea PR send the card back for rework, as on GitHub. Tested in `giteaPr.test.js` ("review feedback comes back as threads rework.js can read").
- [x] `npm test` passes, and the README no longer says PR repos are GitHub-only.

**Deviations** — `pr.js` and `worktree.js` were already past 370 lines and grew by about 20 each. The Gitea code went into its own module rather than splitting them further.
