> Run with: Sonnet 5.6 / medium

# A card's link still opens its task file after it is archived

## Original Requirement

[NEVER REMOVE]

Split out of #63 ("Once done move older todo tasks away to /todo/archive folder and keep in
todo folder just last 20-25 items").

The runner (`plugins/dev-kit/runner/src/archive.js`, 0.53.0) moves the oldest `-DONE.md` files
to `<task dir>/archive/`. The Kanban card keeps `task_file_path: <task dir>/NNN-slug-DONE.md`,
so the file link on an old finished card opens a GitHub 404.

The work is in the Kanban app, repo `svelte-todo-kanban`:

- `src/lib/components/todo/CardDetailView.svelte` builds the link with `githubFileUrl(board.github, todo.task_file_path)`.
- `src/lib/server/taskdir.ts` `makeRoom` archives files too and leaves the same dead link.

Do not simply have the runner write the `archive/` path onto the card: `todoPathFor` in
`src/lib/server/taskfile.ts` would then queue a re-run as `archive/NNN-slug-DONE-TODO.md`,
where no runner looks. Moving such a card back to the agent list works today: the app finds
the file gone and writes a fresh one with the card's text and comments.

## Acceptance criteria

- [ ] The link on a card whose `-DONE.md` was archived opens the file in `archive/`
- [ ] A card with an archived file, moved back to the agent list, still gets a `-TODO.md` directly in the task folder

_GitHub issue #65 — end the commit subject with `(#65)`._
