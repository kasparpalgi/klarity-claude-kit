> Run with: Opus 5.5 / high
> Machine: mate

# Ntfy push notifications

## Original Requirement

[NEVER REMOVE]

Remove Pushbullet from the .env on ../server repo and use everywhere NTFY that I have now loggen in on the browser Claude plugin. Also S23 connected on Matebook so make sure there notifications appear.

_From Kanban card `f28c2d9b-6fff-47d5-a3cd-022d66be18d2`, moved to the agent list._

_GitHub issue #32 — end the commit subject with `(#32)`._

## Results

**Summary** — One ntfy.sh topic now carries every alert, and the S23 shows them.
- **ntfy**: account `kasparp` (free, no reserved topics), so the topic name is the secret. It is `NTFY_TOPIC` in
  `server/.env`; the Pushbullet token is gone from it. The edit was made on the **Mac**, the source the runner's secrets
  sync copies to peers (a copy edited on a peer is overwritten), then synced to karel, dell, winwsl, tservo and mate.
- **S23**: installed the ntfy app from Play, subscribed to the topic, turned on instant delivery and turned off
  battery optimisation over adb. With Firebase alone nothing arrived until the app was opened.
- **Runners**: `NTFY_TOPIC` is set and `PUSHBULLET_ACCESS_TOKEN` is gone on Mac (plist + env, launchd re-bootstrapped,
  log `notify: ntfy → https://ntfy.sh`), Karel, Dell, karel2 WSL and mate. The systemd runners pick it up on their next
  restart (this push). tservo keeps Tambet's own topic.
- **Homelab** (server repo `3253110`, closes its task 059): Pi health check, karel2 C: guard, Karel `ezy-ping`,
  `tekdok-ping`, `nowcast`, LiveKit auto-update, Sentry seed, Dell `deploy-cf`, Immich person albums moved to ntfy, in
  the repo and on the hosts.
- **This repo**: `launchd.plist.example` takes `NTFY_TOPIC`; `runner/README.md` notes the Android and launchd details.

**Files changed** — modified `plugins/dev-kit/runner/{launchd.plist.example,README.md,package.json}` (0.40.2). The
server repo and host configs are listed in server `.claude/todo/059-pushbulletAlertsDead-DONE.md`.

**Verification**
- `npm test`: 267 pass, 0 fail.
- On the S23 (`dumpsys notification`): `🧪 Homelab health check test` (Pi `--test`), `karel2: C: guard test`,
  `[TekDok] test is DOWN`, `[EZY] test cron FAILED`, `[EZY] nowcast cron FAILED`, `[EZY] deploy-cf test`,
  `LiveKit auto-update test`, and a real `Runner ▶ unblocked` from the Mac. Sent with the app closed.
- server: `test_person_albums` 31 OK, `person-albums.py --dry-run` on karel2 exit 0, `bash -n` on every script.

**Deviations** — Left alone: app repos that call Pushbullet in their own code or `.env` (tektok-app
`src/lib/server/pushbullet.ts`, ezysmart-web, job/checker, ezyspace-landing, svelte-hasura-boilerplate `.env`). They
are product features with their own deploys, outside "the server `.env`". The ntfy web app on mate's Chrome is not
subscribed; the phone is the receiver.
