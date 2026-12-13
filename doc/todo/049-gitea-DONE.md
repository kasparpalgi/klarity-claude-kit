# Gitea boards — Horario app tasks run in codenew/horario

## Original Requirement

[NEVER REMOVE]

I want to be able to create tasks from Horario project at https://www.todzz.eu/en/kaspar/klarity
and when moving to TODO list then gets done in https://gitea.swordfish-trench.ts.net/codenew/horario
(can't add it from dropdown in board settings like with Github) and of course initial clone on
all machines and sync .env from Mac. Gitea web interface is open at Mac's Chrome's Claude extension
tabgroup if any access needed to do stuff in Gitea. Would be great if also creating TODO task in
board will create issues in Gitea and all the advantages of this workflow I have with Github.

_GitHub issue #49 — end the commit subject with `(#49)`._

## Decisions

- Gitea is on the tailnet only, and of the runners only the Mac reaches it (ACL); the Kanban on
  Cloudflare cannot reach it at all. Chosen: **the Mac runner bridges it** (user's pick).
- A separate board, **Horario app** (`/en/kaspar/horario-app`), points at Gitea; the old
  Horario board keeps `kasparpalgi/web-horario`.

## Results

- **Kanban** (`svelte-todo-kanban` 73fcf4a): a board's repo may be `host/owner/repo`, pasted as a
  URL in the repo dialog. Every GitHub route and client call skips such a board. New runner op
  `hostedCards` returns the board's open cards with the task file write-task-file would build.
- **Runner** 0.44.0, `src/hosted.js`: each tick, a hosted repo's cards off the last list get a
  Gitea issue (number onto the card), agent-list cards get their `-TODO.md` committed and pushed.
  `issue.js` comments and closes the Gitea issue on landing; `followup.js` files follow-ups there.
  Config `gitea: { host: token }`. README section _Gitea and other private hosts_.
- Not covered: unqueue on leaving the agent list, deleting the file with its card, comment
  mirroring, PR repos, offboarding. Other machines need a tailnet ACL change before they can
  clone; the Mac's clone has no `.env` to sync (only `.env.example`).
- Kanban deploys had failed since 7 Dec (`npm ci`: lockfile missing `picomatch@4.0.7`, so #281
  never shipped either); lockfile synced, deploy green.
- Mac: `repos` entry added for `~/Documents/GitHub/CodeNew/horario`. Its origin pointed at
  `tartu-office…:222`, which no longer resolves; now `ssh://git@gitea.swordfish-trench.ts.net:222/codenew/horario.git`.
  dev-kit is enabled in the Mac's user settings, so the team's `.claude/settings.json` is untouched.
- Left for the user: paste the Gitea URL into the Horario app board's repo dialog (no
  Cloudflare/D1 access from here to find its id), and create the Gitea token. Claude in Chrome
  was not connected to Claude Code on the Mac.
