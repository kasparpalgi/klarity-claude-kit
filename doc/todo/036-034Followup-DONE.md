> Run with: Opus 5.5 / medium
> Machine: dell

# 034 followup

## Original Requirement

[NEVER REMOVE]

034 gave me url that opened empty herder asking me to scan qr code but on the url <https://herdr.servicehost.io/#label=tservo&relay=wss%3A%2F%2Frelay-tservo.servicehost.io&setup=9b0496cf9d38bc7621771dc1eea9626c> I see all the machines but not matebook

_From Kanban card `14d2c232-0bb3-4b7a-9fc7-7796539a2051`, moved to the agent list._

_GitHub issue #36 — end the commit subject with `(#36)`._

## Results

**Summary** — Cause: mate's relay recorded its own address as the phone-app origin.
`phone-app-origin-configured` held `https://relay-mate.servicehost.io`, so 034's setup link opened that relay's own
copy of the app. That copy is a different origin with its own storage, so it was empty and asked for a QR. dell/tservo record
`https://herdr.servicehost.io`, the shared app that lists every machine. I set mate's file to
`https://herdr.servicehost.io` (mode 600). A fresh `setup-link.sh` on mate now prints
`https://herdr.servicehost.io/#label=mate&relay=wss%3A%2F%2Frelay-mate.servicehost.io&setup=…`, the same shape as
the tservo link in the request.

**Left for the owner** — add mate in the herdr.servicehost.io app: print a fresh link on mate and open it within
10 minutes on each device. Each print pairs one device, and the link holds the relay token, so it is not in this file:
`ssh mate 'HERDR_RELAY_ENV=~/.config/herdr/plugins/config/herdr-mobile-relay.events/relay.env bash ~/.local/share/herdr-mobile-relay/current/relay/setup-link.sh'`
(or in herdr on mate, **Herdr Mobile Relay: Show Phone Setup QR**).

**Files changed**

- this repo: `doc/todo/036-034Followup-DONE.md` (renamed, Results). There is no code change, so no version bump.
- server repo `21b2090`: `Mate/README.md` notes the shared app origin and the trap.
- mate (not in git): `~/.config/herdr/plugins/config/herdr-mobile-relay.events/phone-app-origin-configured`.

**Verification**

- [x] `setup-link.sh` on mate (token redacted from the output) prints a `herdr.servicehost.io` link with
  `label=mate` and `relay=wss://relay-mate.servicehost.io`
- [ ] mate appears in the app's machine list: needs the owner to open a fresh link

**Deviations** — Running `setup-link.sh` without arguments refuses to start: it resolves the release's `.env`
instead of the service's `relay.env`. The plugin wrapper (`plugin-setup-link.sh`) or `HERDR_RELAY_ENV=` avoids this,
so the command above sets it.
