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
