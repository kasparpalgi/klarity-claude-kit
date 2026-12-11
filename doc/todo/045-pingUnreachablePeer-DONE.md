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

## Results

**Summary** — Two things:

1. **Denis2 on the Mac (the NOTE).** `job`'s `037-denis2-TODO.md` waited because the Mac skipped
   the whole repo: `dirty working tree — leads/.DS_Store`. #43 ignores only *untracked* OS junk,
   but `job` had `.DS_Store` committed, so Finder's rewrite was a tracked change. Untracked both
   copies in `job` and gitignored them (`job` commit `01d9a94`), then discarded the Mac clone's
   modified `.DS_Store`. The Mac started `037-denis2` at 13:56:19 on 2026-12-11.
2. **The ping.** Two failed secrets sweeps in a row send `Runner ⛔ dell unreachable since HH:MM`,
   and the next answer sends `Runner ▶ dell reachable again`. A one-sweep blip is only logged, as
   before. The outage is kept in `state.json`: the runner restarts on every push, and in memory
   each restart would have begun the outage anew.

**Files changed** — created `plugins/dev-kit/runner/src/peers.js`, `test/peers.test.js`; modified
`src/run.js`, `src/state.js`, `README.md`, `package.json` (0.41.3 → 0.42.0). In `job`: `.gitignore`,
two `.DS_Store` files untracked.

**Verification** — `npm test`: 278/278 pass. `claude plugin validate ./plugins/dev-kit`: passed with
warnings (no icon, license or privacy URL; not from this change). The ping itself was tested with a
fake ntfy, not against a real outage.

**Deviations** — Titles carry the `Runner` prefix every other ping has. `mate` was unreachable from
the Mac during this run (first logged 13:53:26), so it may be the first machine to trigger the ping.
