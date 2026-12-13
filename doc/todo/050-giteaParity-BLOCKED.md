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

## Results

**Summary** — A Gitea board now has the GitHub board's features, except pull-request mode.
The runner on the Mac bridges each one on every tick:

- **Unqueue**: if a card leaves the agent list while it still names a `-TODO.md`, that file goes back to its draft (`docs(todo): … back to draft (#N)`). The runner's claim is released unless a person pinned the machine (`src/hostedFiles.js`).
- **Delete**: if a card is deleted, its draft, `-TODO.md` and `.log` are removed and its Gitea issue is closed. A stem that already has a `-DONE`/`-BLOCKED` file is kept, as `toDelete` does on GitHub. A card counts as deleted only when the Kanban's `cards` op no longer knows its id, so a card that was completed or moved to another board keeps its file.
- **Comments**: card comments and Gitea issue comments are mirrored both ways, deletions included (`src/hostedComments.js`):
  - Each pair is linked twice: `github_comment_id` on the card comment, and an invisible `<!-- kanban:<id> -->` at the end of the Gitea comment.
  - The board's notes and the runner's status line stay on the card. The Results, which are already posted on both sides, are linked rather than copied.
  - A comment is synced only when the card's issue URL is on this host, so a card moved here from a GitHub board cannot lose its comments.
- **Offboarding**: archiving a hosted board drops its clone and its `repos` entry.
- **Kanban** (`svelte-todo-kanban` 239582b, deployed): `hostedCards` now also returns the owner, each card's claim, its issue URL and the comments people wrote. `createComment` and `updateComment` take `github_comment_id`, and `deleteComment` is a new op.
- **Setup**: on the Mac's Chrome, the **Horario app** board is now connected to `gitea.swordfish-trench.ts.net/codenew/horario` (agent list: TODO). `hostedCards` answers for it. Vault holds only Horario's own app secrets (CI signing, deploy, Sentry…); the runner needs none of them, so nothing was taken from it.

**Files changed**
- created `runner/src/gitea.js` (Gitea client, split out of `hosted.js`), `src/hostedFiles.js`, `src/hostedComments.js`, `test/hostedFiles.test.js`, `test/hostedComments.test.js`, `doc/todo/052-giteaPullRequests.md` (follow-up, Backlog)
- modified `src/hosted.js`, `src/offboard.js`, `src/issue.js`, `src/followup.js`, `src/run.js` (imports), `test/hosted.test.js`, `test/offboard.test.js`, `runner/README.md`, `runner/package.json` 0.44.0 → 0.45.0
- Kanban: `src/lib/server/runner/{extras,results}.ts`, `d1/{extras,hosted}.ts`, `cardThread.ts`, `routes/api/runner/__tests__/d1.test.ts`

**Verification**
- runner `npm test`: 307/307 pass. This includes a git test against a real bare remote (unqueue and delete commit, push, update the card, release the claim and close the issue) and a test that runs comment sync through both fake APIs.
- Kanban: `npm run check` gives 0 errors. Runner-op tests (`d1.test.ts`) and the server suite pass, 266/266. The full vitest run fails 2 tests in `boardLoadRace.test.ts`, a store test this change does not touch. Run alone it passes with and without this change, so it is a timing flake under load. Deploy to Cloudflare is green for 239582b.
- Live: after the deploy, the runner API's `hostedCards` returns the Horario app board with its lists, agent list and `userId`.

**Deviations**
- Pull-request mode for Gitea is split out as follow-up `052-giteaPullRequests.md`. It is a separate `gh`-free PR layer, and Horario pushes to `main`.
- Comment *edits* are not mirrored, only creates and deletes.
- If a Gitea comment is copied to the card, it shows as "edited" on Gitea, because the runner adds the link mark to it.

**Left for a human — why this is BLOCKED.** The Mac has no Gitea API token, so it files no issues and mirrors no comments yet. Task files are still written and run without one. Creating an access key needs your say-so, and its value should not pass through an agent. Steps:
1. On the Mac, open https://gitea.swordfish-trench.ts.net/user/settings/applications → *Generate New Token*. Name it `kanban-runner`, with permissions **issue: Read and write** and **repository: Read**.
2. Add it to `~/Documents/GitHub/klarity-claude-kit/plugins/dev-kit/runner/config.json` on the Mac: `"gitea": { "gitea.swordfish-trench.ts.net": "<token>" }`.

After that you can work on Horario from the **Horario app** board: drag a card to TODO and the Mac runs it in `codenew/horario`.
