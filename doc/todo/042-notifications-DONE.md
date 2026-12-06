> Run with: Opus 5.5 / medium
> Machine: dell

# Notifications

## Original Requirement

[NEVER REMOVE]

See the runner notifications this crazy just spaming me sending sending sending fixed

_From Kanban card `08bcf645-4e11-4db9-aa3b-58456a5bca91`, moved to the agent list._

_GitHub issue #42 — end the commit subject with `(#42)`._

## Results

**Summary** — The ntfy history (last 12h) showed two runner spams. (1) `Runner 🔑 logged out`
for the same task (tektok-app 601) every 30 minutes, 23 times overnight: each 30-minute login
retry hit the same wall and notified again. `state.setCooldown` now returns whether the wait is
new; the same `cooldownWhy` set again within an hour of the last one updates the cards but sends
no ping. This also covers a usage wall still up after its reset (re-checked every 15 min). (2)
24 `Runner ▶ unblocked` in two minutes, one per repo, after a shared cause (fetch down) had
blocked every repo. `⛔ blocked` / `▶ unblocked` are now held during a tick and sent as one note
per title (`Runner ▶ unblocked ×24`, one repo per line). The other `🔴 ALERT` / `✅ RECOVERED`
pings on the same topic come from the server monitor, not the runner, and were left alone.

**Files changed**
- modified `plugins/dev-kit/runner/src/notify.js` — `hold()` / `flush()`
- modified `plugins/dev-kit/runner/src/run.js` — repo flips held, flushed at the end of each tick; limit ping only when fresh
- modified `plugins/dev-kit/runner/src/state.js` — `setCooldown` returns `true` for a new wait
- created `plugins/dev-kit/runner/test/notify.test.js`, modified `test/state.test.js`
- modified `plugins/dev-kit/runner/README.md`, `package.json` 0.41.1 → 0.41.2

**Verification** — `npm test` 276 pass / 0 fail; `claude plugin validate ./plugins/dev-kit` passed (pre-existing warnings).

**Deviations** — None
