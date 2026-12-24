> Run with: Opus 5.6 / high
> Machine: dell

# 036 doesn't pick up on karel

## Original Requirement

[NEVER REMOVE]

Fix and make not happen in future

_From Kanban card `4b7a7321-7ce8-4ce6-b592-b3b16884da1e`, moved to the agent list._

_GitHub issue #58 — end the commit subject with `(#58)`._

## Results

**Why 036 was not picked up** — "036" is robi's card #36, "Mine and yours: ↶ takes back only your
own". It was moved to TODO on 24/12 at 19:36:58, addressed to karel. karel's runner was up, but it had
no file to run: the repo still held only the draft `036-ownUndo.md`. The Kanban sends the request that
writes the `-TODO.md` file from the browser, without waiting for it, and this one left no file and no
error comment. Why it got lost is not proven; a closed tab or a dropped connection would look like this.
The runners on windows and tservo had noticed the card, but all they could do was ping the phone.

**Summary** — runner 0.52.0:

- **036 runs now**: I queued it with the new code at 19:59:50, and karel had started it by 20:00:48.
- **It heals itself**: when a card sits in the agent list and its `-TODO` file is missing, a runner
  writes the file itself, with the card's machine, model and comments, and the task starts as usual.
  This takes up to about 17 minutes: each repo is checked every 15, then looked at again 2 minutes
  later, so a write still in progress is left alone.
- **The phone pings only when that fails**, and the note says why.
- `059-boardWriteSurvivesTabClose.md` is a follow-up for the cause itself, in the Kanban's own code.

**Four older cards are left alone.** They are in TODO without a `-TODO` file too, but they were already
pinged weeks ago, and starting them unasked could surprise you. To run one, move it out of TODO and back:
e-stonia 048 "Better design", server 065 "Finamp headphone control", and tekdok-landing 070 "London and
Manchester pages" and 080 "More Estonian subpages".

**Files changed** — created `runner/src/requeue.js`, `runner/test/requeue.test.js`,
`doc/todo/059-boardWriteSurvivesTabClose.md`. Modified `runner/src/{stranded,run,state}.js`,
`runner/test/stranded.test.js`, `runner/README.md`, `runner/package.json` (0.51.0 → 0.52.0).

**Verification**

- `npm test`: 356/356 pass. New tests use real git repos, including two runners queueing the same card
  at once: one file, one comment, both clones clean.
- `claude plugin validate ./plugins/dev-kit`: passed.
- Live: the new code queued robi's real card, and karel started it.
- Not seen yet: a runner finding and healing a lost card on its own timer.
- mate did not answer over ssh, so I could not check that it has the four older cards marked as pinged.

**Deviations** — the Kanban itself is not changed: a push there deploys todzz.eu, so it is a follow-up.
