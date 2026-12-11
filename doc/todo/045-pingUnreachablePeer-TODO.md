> Run with: Opus 5.5 / medium
> Machine: dell

# Ping when a peer runner stays unreachable

## Original Requirement

[NEVER REMOVE]

> Run with: Sonnet 5.5 / medium Machine: mac

# Ping when a peer runner stays unreachable

## Original Requirement

NOTE: first thing make sure 1 task on 'job' repo pick up the denis2 one. Tony2 one on Karel picked up but the Denis2 one on mac didn't.

\--

Follow-up from #44: a card addressed to Dell sat in To Do with no word, because Dell had dropped off the network (\~11:47 on 2026-12-10, still down at 01:00 on 2026-12-11). The Mac's secrets sweep already notices this — `src/run.js` `pushSecrets()` logs `🔑 dell unreachable` on the edge — but only to the Mac's own log file, so nobody sees it.

Send one ntfy ping on that edge (`⛔ dell unreachable since HH:MM`) and one on recovery (`▶ dell reachable again`), through the existing `notify.js`. Consider a grace period (e.g. two consecutive failed sweeps) so a short blip stays quiet — the log shows several 5-minute outages that healed by themselves. Update `runner/README.md` in the same commit.

*GitHub issue #45 — end the commit subject with* `(#45)`*.*

_From Kanban card `735b9c51-0b04-4cf8-8ca1-a2cf727c221a`, moved to the agent list._

_GitHub issue #45 — end the commit subject with `(#45)`._
