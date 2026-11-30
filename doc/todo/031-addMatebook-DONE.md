> Run with: Opus 5.5 / high
> Machine: mac

# Add Matebook

## Original Requirement

[NEVER REMOVE]

Add (only for me) the MateBook to the dropdown as an option to pick as the runner on the Kanban board. Remember just that it's local IP is either 192.168.1.244 at home or at 192.168.0.244 at the office. I have already set the SSH port locally to 5451. And that port is forwarded. So it shall be accessible from the office via SSH, too. Make sure all machines access it also when at home (in office already set up).

There's a browser open and [google.com](http://google.com) open at Chrome's Claude plugin group, so remember to use that browser when a session in this machine needs a browser.  

Also when in Mac .env updated then update also in Matebook

_From Kanban card `fa91b3e9-1cfe-4439-a2c0-7ba9d6e64966`, moved to the agent list._

_GitHub issue #31 — end the commit subject with `(#31)`._

## Results

**Summary** — The MateBook (`mate`) is a Kanban runner you alone can pick, and every machine reaches it at home
or in the office.

- **Board** (svelte-todo-kanban `092dadb`, task 269, deployed): **Kaspar MateBook** is in the agent machine
  dropdown, and only `kaspar@e-stonia.co.uk` sees it (`machinesFor(email)`). A card set to it writes
  `> Machine: mate`. D1 `todos.agent_machine` CHECK takes `mate` (migration 0005, the #268 rebuild): proven on a
  prod copy, then staging, then production. All child row counts are equal and the Time Travel bookmark is in
  that task file.
- **SSH at home** (server `bf883d2`): the home forward `88.196.28.142:5451` reached the laptop but its ufw
  only allowed 5451 from private ranges. It is now open (`5451/tcp` from anywhere), and sshd takes keys only
  from the internet; password login still works from private networks (`99-lan-password.conf`). Every
  mesh alias `mate` now probes the nearest address first (`Match originalhost mate exec`, 2 s) and
  falls back to the other site: site A → `192.168.0.244`, else the home forward; site B → `192.168.1.244`,
  else office via `karel`; cloud → the home forward, else office via `karel`. `HostKeyAlias mate` everywhere.
  The laptop's own aliases use public addresses (both routers loop them back), except `dell`/`pi`, which
  try the home LAN first. `mesh.sh` rerun from Dell: 9 × 10 `ok` with the laptop at home.
- **Runner on mate**: `klarity-claude-kit` cloned, `config.json` = the Mac's with `machine: ["mate",
  "matebook"]`, `auto: false`, `handOver: false`, no peers. `dev-kit@klarity` installed, pnpm/yarn, linger on,
  `herdr-server` + `kanban-runner` user units (in server `Mate/kanban-runner/`), Karel's
  `~/.config/kanban-runner.env`, repos cloned by `npm run onboard -- --no-peers`.
- **`.env` Mac → mate**: the Mac's runner config now has `mate` in `peers` (and `machines`), so each Mac
  board sweep pushes every changed `.env` to the MateBook (`syncSecrets`).
- **Browser**: no Chrome is connected to this Mac session, so the open Chrome is the MateBook's. Its
  `~/.claude/CLAUDE.md` now tells sessions there to use it, and runner sessions start with `claude --chrome` (default).

**Files changed**
- this repo: `plugins/dev-kit/runner/README.md`, `config.example.json`, `package.json` 0.40.0 → 0.40.1, this file
- svelte-todo-kanban `092dadb`: `agentMachine.ts`, `CardDetailView.svelte`, `schema/cards.ts`, drizzle 0005 +
  snapshot + journal, Hasura `1816000000000_add_mate_to_agent_machine`, 3 locales, 2 tests, 0.51.0
- server `bf883d2`: `Dell/ssh-mesh/mesh.sh` + README, `Mate/README.md`, `Mate/kanban-runner/*.service`, `AGENTS.md`
- not in git: on mate `/etc/ssh/sshd_config.d/{10-ssh-server,99-lan-password}.conf`, ufw rule,
  `~/.config/systemd/user/*.service`, `~/.config/kanban-runner.env`, `~/.claude/CLAUDE.md`, runner `config.json`;
  on the Mac the runner `config.json` (`peers.mate`, `machines`)

**Verification**
- [x] mesh matrix from Dell, laptop at home: 9 sources × 10 targets `ok` (`mate → dell` failed before the LAN probe)
- [x] home forward from outside: oracle → `88.196.28.142:5451` key login ok, password refused
  (`Permission denied (publickey)`); `sshd -T` gives password yes for a LAN address, no for a public one
- [x] svelte-todo-kanban: vitest 712 passed / 21 skipped, e2e 32 passed, svelte-check 0 errors; D1 0005 on a prod
  copy, staging and production with all 10 child counts equal; Cloudflare deploy of `092dadb` succeeded.
  Not clicked through in a signed-in browser (Kaspar's account)
- [x] mate: onboarding added 21 repos (22 in total), `npm run check` lists them, `kanban-runner` is active
  and watching 22 repos; one `npm ci` failed (`tekdok-landing`), and a task there will install its deps itself
- [x] `.env`: `node src/secrets.js` from the Mac → `mate: 14 repo(s) updated`, then a dry run says `in sync`
- [x] runner `npm test`: 267 pass, 0 fail

**Deviations**
- "Only for me" is the dropdown only: the API still accepts `mate` from anyone, as it does every listed
  machine. A crafted request could address a card to the laptop, but only boards you share are in reach.
- Password SSH is now refused from the internet (keys only), which is safer now that the port is public. LAN logins
  still accept a password.
- `handOver: false`: a card you sent to the MateBook waits for it, even while the laptop is shut.
- `NTFY_TOPIC` is unset on mate, as on the other runners, so it sends no phone pings.
