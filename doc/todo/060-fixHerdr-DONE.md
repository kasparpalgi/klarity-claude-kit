> Run with: Opus 5.6 / medium
> Machine: mate

# Fix herdr

## Original Requirement

[NEVER REMOVE]

# Error 1033

Ray ID: a6f9c6415838542d •2026-12-25 18:05:31 UTC

## Cloudflare Tunnel error

## What happened?

You've requested a page on a website ([herdr.servicehost.io](http://herdr.servicehost.io)) that is on the [Cloudflare](https://www.cloudflare.com/5xx-error-landing/) network. The host ([herdr.servicehost.io](http://herdr.servicehost.io)) is configured as a Cloudflare Tunnel, and Cloudflare is currently unable to resolve it.

## What can I do?

**If you are a visitor of this website:**\
Please try again in a few minutes.

**If you are the owner of this website:**\
Ensure that cloudflared is running and can reach the network. You may wish to enable [load balancing](https://developers.cloudflare.com/cloudflare-one/connections/connect-networks/routing-to-tunnel/lb/) for your tunnel.

---

use browser if cloudfare needed - logged in on mate

_From Kanban card `05fd2b7b-eeb4-45ac-8f74-62833554fdf6`, moved to the agent list._

_GitHub issue #60 — end the commit subject with `(#60)`._

## Results

**Summary** — `https://herdr.servicehost.io` works again and no longer depends on the Mac.

- **Cause:** the hostname went to a tunnel on the Mac Mini. karel and tservo, at the same site, both
  booted at 16:46 today, and the Mac dropped off the network around then and has not come back: most likely a power cut.
- **Fix:** dell, which stayed up, now serves the page. A small proxy (`herdr-app.service`) sends
  page requests to dell's own relay and pipes WebSockets to the Mac's relay over ssh, because paired
  devices store `wss://herdr.servicehost.io` as the Mac's address. No device needs pairing again.
- The DNS record was moved with `cloudflared` on dell, so the Cloudflare dashboard was not needed.

**Left for the owner** — switch the Mac Mini on. It does not answer on its LAN or on Tailscale. To make
it start by itself after a power cut: `sudo pmset -a autorestart 1` on the Mac.

**Files changed**

- this repo: only this file (no code change, so no version bump)
- server repo `5e46df1`: created `Dell/herdr-app/` (proxy, unit, README with the undo command), modified `Karel/kanban-runner/README.md`
- dell: the unit and proxy installed, one ingress rule in the relay's `cloudflared/config.yml` (backup `.bak-060`)
- Cloudflare: CNAME `herdr` moved from tunnel `5bd5431d…` (kaspar-mac) to `e7da9352…` (servo)

**Verification**

- [x] Chrome on mate: the app loads with its saved pairings, 5/6 relays connected
- [x] `/healthz` of the servo, karel, karel2, tservo and mate relays: 200 after the change
- [x] WebSocket pipe: handshake through the proxy to karel's relay returned `101`, `herdr-e2ee-v2`
- [ ] the same pipe to the Mac: not testable while it is off. It assumes the Mac's relay uses the default port 8375

**Deviations** — None
