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
