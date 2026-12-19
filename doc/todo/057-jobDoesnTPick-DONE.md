> Run with: Opus 5.5 / xhigh

# job repo doesn't pick up

## Original Requirement

[NEVER REMOVE]

has 3 items in todo

Also make sure that this doesn't happen anymore. I also had some kind of cart that will self-heal the thing if this happens again. Because this thing is happening pretty often I need to create the cart here that doesn't pick up doesn't pick up doesn't pick up. See also the past that doesn't pick up to do that.

_From Kanban card `f6be862f-c627-491a-81c3-15a276107de1`, moved to the agent list._

_GitHub issue #57 — end the commit subject with `(#57)`._

## Results

**Why job's three cards were not picked up** — every runner that may take them was stopped at
the same time, and the cards did not say so (checked over ssh on 19/12 at 16:32):

| Runner | State |
| --- | --- |
| mac | Claude login expired, since about 14:27 today |
| windows | Claude login expired, since 26/11 |
| karel, dell, mate | usage limit until 19:21. All three use one Claude Pro account, so they stop together |
| tservo | had room (27% used), but has `"auto": false` on purpose: Tambet's own account |

- 043 and 087 are Auto. dell started 043 at 16:09, hit the limit at 16:17 and gave it back.
- 092 is addressed to `mate`, so it waits for mate's limit to reset.

Nothing is wrong with the job repo. With no action, dell, karel and mate go on after 19:21.

**A bug behind "this happens often"** — a logged-out runner kept claiming Auto cards. Every 30
minutes it claimed one, died on the login and, without `handOver`, never gave it back. windows
claimed tektok-app's 601 722 times from 3 to 19 December and kept it from every working runner.
The phone was told about the lost login once. Lost logins were also behind #27, #28, #29 and #54.

**Summary** — runner 0.50.0:

- **A logged-out runner claims nothing.** Each tick asks `claude auth status` (0.1 s, no tokens).
- **It heals itself after the `/login`**: it takes tasks on its next tick, not up to 30 minutes later.
- **You hear about it in time**: `Runner 🔑 login ends soon` each morning from six days before a
  login's last date, and `Runner 🔑 logged out` each morning until it is fixed.
- **Auto cards are given back** by a stopped runner even without `handOver` (windows, 601). 0.50.0 missed
  601 itself: its file names no card, the runner had adopted one by path. Fixed in 0.50.1.
- **The card says why nobody takes it**, after ten minutes in the queue: `⏳ Waiting on a free runner
  since 16:20 · dell: usage limit, back 19:21 · mac: Claude login expired on mac as klarity, run /login there`.
- The hand-over commit no longer calls a lost login a usage limit, as it did on this very task.

The earlier self-healing (#10 the `unstick` fixer, #12 the hand-over) covers a task that fails twice
and one machine at its limit. It could not help when all the machines were stopped.

**What only a person can do**

1. On the Mac, as `klarity`: `claude`, then `/login`. It has its own Claude account, so job's 043 and
   087 can start within a minute or so, without waiting for 19:21.
2. On windows, in WSL as `win`: the same. It shares the account that is at its limit, so it adds
   no capacity today, only a working runner later.
3. Logins that end next: karel and tservo by 25/12, dell by 28/12, mate by 16/01. Each may end up to
   three days sooner.

**Files changed** — created `runner/src/login.js`, `runner/src/noneFree.js`, `runner/test/login.test.js`,
`runner/test/noneFree.test.js`. Modified `runner/src/{run,handover,status,headroom,usage}.js`,
`runner/test/{smoke,handover,status}.test.js`, `runner/README.md`, `runner/package.json` (0.49.0 → 0.50.1). 0.50.1 also changed `runner/src/{claim,unstick}.js`.

**Verification**

- `npm test`: 346/346 pass, 17 new. One runs the real `run.js` end to end: logged out it starts
  nothing, and on the first tick after the login it runs the task.
- `claude plugin validate ./plugins/dev-kit`: passed.
- `npm run check` on tservo shows its plan and when its login ends.
- On the Mac and windows the CLI gives no `/usage` report while logged out, which is the second sign the
  runner asks for before it stops a machine.
- Live on every runner since 16:48: 043 and 087 show `⏳ Waiting on a free runner since 16:39` with the
  reason of dell, mac, karel and windows, and 092 shows `⏳ Waiting on mate … back 19:21`. windows gave back
  ezyspace-landing's 030 and ezysmart-web's 220.
- Not seen yet: a real `/login` on the Mac being noticed by its runner. Nobody has logged in there.

**Deviations** — I did not address job's cards to tservo, though it had room: it bills Tambet's own
account, and its `"auto": false` was set for exactly that. Several machines on one account still stop
together. The runner can only say so; more capacity needs another account or a bigger plan.
