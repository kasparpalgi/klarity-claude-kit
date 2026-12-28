> Run with: Opus 5.5 / high
> Machine: dell

# A herdr mobile relay on the MateBook (mate)

## Original Requirement

[NEVER REMOVE]

> Run with: Sonnet 5 / medium Machine: dell

# A herdr mobile relay on the MateBook (mate)

## Original Requirement

\[NEVER REMOVE\]

Follow-up of #24 (033). Its note asked for "URL to add to my list of relays on all devices also herdr matebook". mate has no relay to give a URL for: on 2026-11-30 it had `herdr` and a `herdr-server` unit, but no `herdr-mobile-relay` plugin, no `cloudflared` and no tunnel.

Set one up the way dell has it:

- Install `cloudflared` and the herdr-mobile-relay plugin on mate (user `ksp`), with a `herdr-mobile-relay` user unit like dell's (`~/.config/systemd/user/herdr-mobile-relay.service`).
- Create a Cloudflare tunnel for it from dell (its `~/.cloudflared/cert.pem` can create tunnels and DNS routes), e.g. `relay-mate.servicehost.io`, and copy only that tunnel's credentials to mate.
- Record the unit in server `Mate/` next to `Mate/kanban-runner/`.
- The owner pairs the phone and each device's relay PWA with the new URL.

Report the URL at the end of the run.

*GitHub issue #34 — end the commit subject with* `(#34)`*.*

_From Kanban card `72024f48-2735-49db-9054-f4e0b6b41416`, moved to the agent list._

_GitHub issue #34 — end the commit subject with `(#34)`._

## Results

**Relay URL: https://relay-mate.servicehost.io** (verified by the relay's own stable setup: public status, instance,
version and protocol match the local relay).

**Summary** — mate now runs its own herdr mobile relay, set up the way dell's is:

- `cloudflared` 2026.10.2 from pacman, plugin `herdr-mobile-relay` 0.28.0 (`herdr plugin install --yes
  0cv/herdr-mobile-relay`, auto-setup off) for user `ksp`.
- Tunnel `herdr-mobile-relay-mate` (`1966093b-f1dd-4f3d-8b99-438e318948a2`) and its CNAME were created on dell.
  Only that tunnel's credentials went to mate (`…/herdr-mobile-relay.events/cloudflared/tunnel-credentials.json`).
  The scratch copy on dell was deleted, and `cert.pem` is not on mate.
- I ran the plugin's `stable-setup.sh` on mate to adopt that config (`HERDR_STABLE_REUSE_CONFIG=1`). It wrote
  `relay.env` with a new relay token and installed `~/.config/systemd/user/herdr-mobile-relay.service`, which is
  active and enabled (linger on).
- Recorded in server `1d7fd78`: `Mate/herdr-mobile-relay/herdr-mobile-relay.service` plus a "herdr mobile relay"
  section in `Mate/README.md` (URL, tunnel, how to pair).

**Left for the owner** — pair the phone and each device's relay PWA. On mate, run
`bash ~/.local/share/herdr-mobile-relay/current/relay/plugin-setup-link.sh` (or in herdr **Herdr Mobile Relay: Show
Phone Setup QR**) and open the link within 10 minutes. Each print pairs one device. On a phone that is already
paired: `mate` → Devices → **Invite Device**.

**Files changed**

- this repo: `doc/todo/034-mateHerdrRelay-DONE.md` (renamed, Results). There is no code change, so no version bump.
- server repo: created `Mate/herdr-mobile-relay/herdr-mobile-relay.service`, modified `Mate/README.md`.
- mate (not in git): the plugin, the relay release, `cloudflared`, `relay.env`, `cloudflared/config.yml` and
  credentials, and the user unit.

**Verification**

- [x] stable setup: local health ready, agent inventory ✓, public DNS ✓, HTTPS relay health ✓
- [x] `systemctl --user is-active/is-enabled herdr-mobile-relay` on mate: `active` / `enabled`; `Linger=yes`
- [x] `curl https://relay-mate.servicehost.io/` answers (307 to the app) from dell
- [ ] pairing a device: left for the owner (the link holds the token, so it is not printed here)

**Deviations**

- The first `cloudflared tunnel route dns herdr-mobile-relay-mate …` on dell put the CNAME on `minio-tunnel`,
  because `/etc/cloudflared/config.yml` (`tunnel: minio-tunnel`) overrode the tunnel I named. I re-ran it with
  `--config <empty file> --overwrite-dns <uuid>`, so the record now points at the mate tunnel. The README
  records this trap.
- mate runs relay 0.28.0. dell is still on 0.25.1, and both speak protocol 3.
- I added no `relay-mate.servicehost.eu` alias. The other relays have one, but the task asked only for `.io`.
