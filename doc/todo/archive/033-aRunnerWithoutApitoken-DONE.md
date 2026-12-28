> Run with: Opus 5.5 / high
> Machine: dell

# A runner without apiToken must not claim Auto tasks

## Original Requirement

[NEVER REMOVE]

> Run with: Opus 5.5 / high

# A runner without apiToken must not claim Auto tasks

## Original Requirement

\[NEVER REMOVE\]

Follow-up of #18. On 2026-11-20 tektok-app's 548 ran on two machines at once. The mac handed it over at 22:28:01 (`> Machine: mac` dropped), dell won the card's claim at 22:28:17 ("claimed for dell" in its journal), and windows pushed `chore(todo): claim 548 for windows` at 22:28:39. Windows still has no `apiToken` (018 asked the owner to add it), so `claim()` falls back to `pushClaim`, a lock that runners with a token never read. The `kanban: OFF` warning from 0.38.3 only logs it.

Make the double run impossible whatever the config says:

- A runner without `apiToken` takes only tasks addressed to it by `> Machine:`. It skips an Auto task with a card id (`_From Kanban card …_`), since it cannot take that card's lock, and says so once per task in its log.
- A runner with a token checks `origin`'s copy of the file just before it starts and stands down when a `> Machine:` line there names another runner (the pushed claim of an older or tokenless runner).
- Tests for both in `test/claim.test.js`.

The owner still adds `apiToken` on windows (018, step 1).

NOTE: at the end of you final report message on display and on TODO file give URL to add to my list of relays on all devices also herdr matebook.

*GitHub issue #24 — end the commit subject with* `(#24)`*.*

_From Kanban card `c2d666b5-2403-4a18-a7e9-e0bb7236da66`, moved to the agent list._

## Results

**Summary** — The double run can no longer happen from either side.

- *Tokenless runner skips Auto tasks*: already shipped in `3dcdb47` (`fix(runner): a runner without
  apiToken claims no Auto task (#24)`, runner 0.38.4). `claimsAuto()` in `src/claim.js` keeps a named
  runner without `apiToken` off every Auto task, card id or not, and `run.js` logs
  `skip … is Auto, and without an apiToken …` once per task. Checked it is still wired in and tested.
- *Token runner reads origin before it claims* (new): `claim()` now fetches origin's base branch into the
  runner's private ref (`refs/kanban-runner/<base>`, no `origin/*` update, so it never races an agent's
  `git pull`) and reads the task file there. A `> Machine:` line naming another runner — the pushed claim
  of an older or tokenless runner, landed since the last pull — returns false before the card is touched;
  the log says `claimed by another machine` and the 10-minute re-ask applies. A line naming this runner, no
  line, no file on origin, or an unreachable origin claims as before. The fetch moved out of `onList` into
  a shared `fetchBase()` in `src/leave.js`.

**Files changed**

- modified `plugins/dev-kit/runner/src/claim.js` — `pushedBy()`, checked first in `claim()` when there is a Kanban
- modified `plugins/dev-kit/runner/src/leave.js` — `fetchBase()` extracted, `onList` uses it
- modified `plugins/dev-kit/runner/test/claim.test.js` — `origin()` helper; new test "a runner with a token
  stands down when origin's copy names another runner (#24)"
- modified `plugins/dev-kit/runner/README.md` — the origin check in the apiToken paragraph
- modified `plugins/dev-kit/runner/package.json` — 0.40.2 → 0.40.3
- created `doc/todo/035-mateHerdrRelay.md` — Backlog follow-up for the relay on mate (see below)

**Verification**

- [x] `npm test` — 268/268 pass
- [x] the new test fails with the origin check removed (1 fail), passes with it
- [x] `claude plugin validate ./plugins/dev-kit` — passed

**Deviations**

- Part 1 needed no new code (`3dcdb47`). It is stricter than asked: a tokenless named runner skips every
  Auto task, not only those with a card id, since a card-less one gets adopted as a card by the token
  runners and its pushed line would race that lock the same way.
- The origin check runs just before the card swap rather than after it, so standing down never has to
  give a won card back.
- The owner still adds `apiToken` on windows (018, step 1).

**Relay URL (note in the request)**

- dell (this machine): `https://relay-servo.servicehost.io` (also `relay-servo.servicehost.eu`). Pair it
  with the token from dell's relay config; the token is not printed here.
- MateBook (mate): **no URL exists yet**. mate has `herdr` and `herdr-server`, but no herdr-mobile-relay
  plugin, no `cloudflared` and no tunnel. Filed `035-mateHerdrRelay.md` to the Backlog to set one up
  (e.g. `relay-mate.servicehost.io`); you pair the devices once it exists.
