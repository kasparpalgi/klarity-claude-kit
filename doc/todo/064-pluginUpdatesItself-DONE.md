> Run with: Opus 5.6 / medium
> Machine: dell

# The runner keeps the installed dev-kit plugin up to date

## Original Requirement

[NEVER REMOVE]

> Run with: Sonnet 5.6 / medium

# The runner keeps the installed dev-kit plugin up to date

## Original Requirement

\[NEVER REMOVE\]

Found while doing svelte-todo-kanban#289. The runner updates its own code (`src/selfUpdate.js`), but the `/todo` skill its sessions run is the installed plugin, and nothing updates that. On dell the user-level install was still 0.20.0 from 2026-10-20 while the repo was at 0.26.1, so `> Plan first` (added to the skill in between) did nothing there. Dell was updated by hand to 0.27.0 on 2026-12-28. The other machines were not checked.

When `plugins/dev-kit/.claude-plugin/plugin.json` has a newer version than the installed plugin, the runner should run, between tasks:

- `claude plugin marketplace update klarity`
- `claude plugin update dev-kit@klarity --scope user` (without `--scope` it updated only the project install of the folder it ran in)

A failed update is a log line, never a stopped queue.

## Acceptance criteria

- [ ] After a plugin version bump on `main`, each runner's next session runs the new skill
- [ ] A failed update is logged and the queue goes on
- [ ] `npm run check` prints the installed and the current plugin version

*GitHub issue #64 — end the commit subject with* `(#64)`*.*

_From Kanban card `d6da60d9-4496-4ae3-aaba-18a548c92aad`, moved to the agent list._

_GitHub issue #64 — end the commit subject with `(#64)`._

## Results

**Summary** — Every ten minutes, between tasks and right after its own self-update, the runner compares the user-level `dev-kit` install with `plugin.json` in its checkout. When the checkout is newer it runs `claude plugin marketplace update klarity` and `claude plugin update dev-kit@klarity --scope user`, then reads the version back. Runner is 0.54.0; the plugin itself did not change.

**Files changed** — created `runner/src/pluginUpdate.js`, `runner/test/pluginUpdate.test.js`; modified `runner/src/run.js`, `runner/README.md`, `runner/package.json`. Code commit: `c1aa6fd`.

**Verification** — `npm test`: 367 pass, 0 fail. `claude plugin validate`: passed. Live results per machine are below.

**Acceptance criteria**

- [x] After a plugin version bump on `main`, each runner's next session runs the new skill — real daemon logs: karel `↻ dev-kit plugin updated 0.26.0 → 0.27.0`, karel2 (windows) `0.20.0 → 0.27.0`; a new session on karel loaded `dev-kit/0.27.0`. Dell was already on 0.27.0. mate went `0.26.0 → 0.27.0` and mac `0.20.0 → 0.27.0` the same way. The check runs every ten minutes, so a session started sooner than that after a bump can still get the old skill.
- [x] A failed update is logged and the queue goes on — `updatePlugin` throws (test "a failed, empty or impossible update throws", and a real run without `claude` on PATH: `spawn claude ENOENT`); `updateSelf` in `run.js` catches it and logs `plugin update failed: …`. The catch was read, not exercised in a running daemon.
- [x] `npm run check` prints the installed and the current plugin version — on karel: `plugin: dev-kit 0.27.0 installed, 0.27.0 current`

**Deviations** — A machine with no user-level install gets a log line naming the install command, not an automatic install. Old project-level installs (0.14.1, 0.20.0) are left as they are: a session in such a repo loaded the user-level 0.27.0.
