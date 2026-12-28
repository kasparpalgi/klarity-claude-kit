> Run with: Opus 5.5 / medium
> Machine: dell

# TekDok down

## Original Requirement

[NEVER REMOVE]

Got ntfy notification something like tekdok down or so and problems with Vercel. In Vercel is just the landing page? What's wrong there, fix and make sure won't happen again or if happens then self heals.

_From Kanban card `005833eb-4906-42fa-81b4-82b931961a3a`, moved to the agent list._

_GitHub issue #33 — end the commit subject with `(#33)`._

## Results

**Summary** — TekDok was never down. The app runs on Cloudflare Workers at `app.mytekdok.com`
and its `/api/health` answers ok (29 gigs, D1 bound). Only the landing (`mytekdok.com`) is on
Vercel, which is why Vercel shows just the landing page — that is by design (tektok-app AGENTS.md:
"the app runs on Cloudflare"). The ntfy "[TekDok] app is DOWN" came from Karel's uptime cron
(`server/Karel/tekdok-crons/tekdok-ping.sh`), which still probed the old `tektok-app.vercel.app`.
That Vercel deployment has answered 404 `DEPLOYMENT_NOT_FOUND` since 2026-10-06, so the cron
alerted every 10 minutes about a URL that no longer exists.

Fixed in `server` `e0a453b`, and deployed on Karel:
- the crontab now probes `https://app.mytekdok.com` (live run: ok)
- alerts fire only when the state changes: the first failure, a reminder every 6 h while it
  stays down, and one "recovered" note (state file `~/tekdok-crons/.down-<name>`). A real outage
  still alerts, but a stuck one can no longer flood ntfy.
- a 404 alert now says the probe URL itself is gone, so a host move reads as a crontab fix and
  not an outage

Nothing on the app side needs self-healing. Cloudflare runs the Worker, and the monitor now
reports both the outage and the recovery.

**Files changed** (in `server`, not this repo)
- modified `Karel/tekdok-crons/tekdok-ping.sh` — state-change alerts, 404 hint
- modified `Karel/tekdok-crons/README.md` — app target, why, crontab
- modified `Karel/tekdok-crons/tekdok-crons.env.example` — comment
- Karel: script copied, crontab line swapped (backup `/tmp/ct.bak`)

**Verification**
- [x] `bash -n` on the script
- [x] stubbed-curl run: 3 failures → 1 alert, a reminder after 6 h → 2, recovery → 1 "recovered"
  note, state file cleared
- [x] live on Karel: `tekdok-ping.sh app https://app.mytekdok.com` → ok, no down state

**Deviations** — The fix lives in the `server` repo. This repo only gets the task file.
