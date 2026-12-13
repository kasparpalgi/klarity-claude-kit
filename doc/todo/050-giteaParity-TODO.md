> Run with: Opus 5.5 / high
> Machine: karel

# Gitea boards: the rest of the GitHub parity

## Original Requirement

[NEVER REMOVE]

> Run with: Opus 5.5 / high

# Gitea boards: the rest of the GitHub parity

## Original Requirement

\[NEVER REMOVE\]

Note: use Chrome Claude extension on Mac - there's open <https://office.swordfish-trench.ts.net:8200/ui/vault/secrets/horario/list> so take what's needed from browser and when you finish tell me if all done and I can start doing Horario from Kanban board

\--

Follow-up of #49 (`doc/todo/049-gitea-DONE.md`). A board whose repo is `host/owner/repo`(Horario app → `gitea.swordfish-trench.ts.net/codenew/horario`) is served by the Mac runner's `src/hosted.js`, because the Kanban on Cloudflare cannot reach the tailnet Gitea. Not done yet, compared with GitHub:

- Moving a card out of TODO doesn't pull its task back (GitHub: `unqueue` renames the `-TODO`file back to its draft).
- Deleting a card doesn't delete its file (GitHub: `delete-task-file`, #79), so the runner could still run it.
- Card comments aren't copied to the Gitea issue (GitHub: `create-comment` / `delete-comment`, and the webhook mirrors issue comments back onto the card).
- Pull-request mode (`pullRequests`, `pr.js`, `worktree.js`, `rework.js` use `gh`) and archiving the board (`offboard.js` — `repoOf` ignores hosted names, so an archived Gitea board's clone and config entry are kept) only work for GitHub.

Notes:

- The runner sees where cards *are*, not that they moved: unqueue and delete need the poll to notice a card's absence from the agent list / from the board (e.g. the `left` set, or a `hostedCards` field listing the board's queued task paths), not an event.
- Horario does not use `.env`: its secrets live in Vault at https://office.swordfish-trench.ts.net:8200/ui/vault/secrets/horario/list. Only the Mac reaches the tailnet hosts.

*GitHub issue #50 — end the commit subject with* `(#50)`*.*

_From Kanban card `94e8299f-6281-4fc7-adf5-5d7798373690`, moved to the agent list._

_GitHub issue #50 — end the commit subject with `(#50)`._
