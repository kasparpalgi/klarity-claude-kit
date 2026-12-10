> Run with: Opus 5.5 / medium
> Machine: mac

# Temp task on sdell servo

## Original Requirement

[NEVER REMOVE]

I created a task and moved to do folder in Dell and it doesn't pick up check why it doesn't pick up and fix it.

_From Kanban card `b585af32-5986-4c09-a992-102002f942f7`, moved to the agent list._

_GitHub issue #44 — end the commit subject with `(#44)`._

## Results

**Summary** — The card was not picked up because **the Dell runner is offline**, not because
of the queue or the runner code. From this Mac on 2026-12-11 ~01:05 EET:

- `ssh dell` (88.196.28.142:22) → "Network is unreachable"; the LAN address 192.168.0.111
  → "Host is down". From karel (same LAN, 192.168.0.107): ARP entry for .111 `INCOMPLETE`,
  no ping. A port-22 sweep of 192.168.0.0/24 finds only tservo (.18) and this Mac — Dell is
  not on the network under another address either.
- The Mac runner's log (`~/Library/Logs/kanban-runner.log`) has `🔑 dell unreachable` at
  11:47:39 on 2026-12-10, logged again at 16:17:42 after a restart, and no
  `dell reachable again` since. Earlier outages healed within ~5 minutes; this one did not.
- karel and mate answer normally, so it is Dell alone.

A card addressed `> Machine: dell` only runs on Dell, so it waits until Dell is back; nothing
on the board side is wrong. Nothing to change in code for the cause. The gap is that the
outage was only written to the Mac's log — filed as Backlog follow-up `045-pingUnreachablePeer.md`
(ping on the unreachable/recovered edge).

**What you need to do** — power on / reconnect the Dell box (check power, the network cable
and that it got 192.168.0.111 again). Once `ssh dell 'systemctl --user is-active kanban-runner'`
says `active`, it picks the card up on its next tick. If it can't come back soon, re-address
the card's task file to `> Machine:` another runner (or remove the line for Auto).

**Files changed** — modified `doc/todo/044-tempTaskOnSdell-BLOCKED.md` (this file); created
`doc/todo/045-pingUnreachablePeer.md` (Backlog follow-up).

**Verification** — no code changed, so no `npm test` / plugin validate needed. Diagnosis
checks as listed above.

**Deviations** — Task said "fix it"; the fix is physical (Dell is off the network), so this
ends BLOCKED on a person.
