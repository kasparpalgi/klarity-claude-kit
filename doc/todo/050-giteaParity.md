> Run with: Opus 5.5 / high

# Gitea boards: the rest of the GitHub parity

## Original Requirement

[NEVER REMOVE]

Follow-up of #49 (`doc/todo/049-gitea-DONE.md`). A board whose repo is `host/owner/repo`
(Horario app → `gitea.swordfish-trench.ts.net/codenew/horario`) is served by the Mac runner's
`src/hosted.js`, because the Kanban on Cloudflare cannot reach the tailnet Gitea. Not done yet,
compared with GitHub:

- Moving a card out of TODO doesn't pull its task back (GitHub: `unqueue` renames the `-TODO`
  file back to its draft).
- Deleting a card doesn't delete its file (GitHub: `delete-task-file`, #79), so the runner could
  still run it.
- Card comments aren't copied to the Gitea issue (GitHub: `create-comment` / `delete-comment`,
  and the webhook mirrors issue comments back onto the card).
- Pull-request mode (`pullRequests`, `pr.js`, `worktree.js`, `rework.js` use `gh`) and archiving
  the board (`offboard.js` — `repoOf` ignores hosted names, so an archived Gitea board's clone
  and config entry are kept) only work for GitHub.

Notes:

- The runner sees where cards _are_, not that they moved: unqueue and delete need the poll to
  notice a card's absence from the agent list / from the board (e.g. the `left` set, or a
  `hostedCards` field listing the board's queued task paths), not an event.
- Horario does not use `.env`: its secrets live in Vault at
  https://office.swordfish-trench.ts.net:8200/ui/vault/secrets/horario/list. Only the Mac
  reaches the tailnet hosts.

_GitHub issue #50 — end the commit subject with `(#50)`._
