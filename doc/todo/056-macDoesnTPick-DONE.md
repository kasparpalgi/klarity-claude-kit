> Run with: Opus 5.5 / medium
> Machine: karel

# Mac doesn't pick up job repo's task

## Original Requirement

[NEVER REMOVE]

Task : SEO build 4/4: Estonian keyword grouping by word stem

_From Kanban card `de191bd6-b192-4130-9856-bbdaa186c2df`, moved to the agent list._

_GitHub issue #56 — end the commit subject with `(#56)`._

## Results

**Summary** — The Mac was not skipping the job repo's task 074 (`> Machine: mac`, pushed
22:07). Its whole runner was stuck. At 22:06 a `git fetch origin` in ezysmart-web lost its
connection without a close, and git waits forever on that. The tick visits repos one by one,
so every repo after it stopped too.

- **Freed the Mac**: killed that one fetch at 22:14:42. That caused the 22:14 note
  "ezysmart-web — cannot reach origin (fetch failed)". The runner restarted on the current
  code and started 074 at 22:15:56.
- **Fix**: the runner's git now gives up after 60 s with no data over https
  (`GIT_HTTP_LOW_SPEED_LIMIT` / `GIT_HTTP_LOW_SPEED_TIME`), and a fetch over ssh after
  10 minutes. The repo then counts as "cannot reach origin" for that tick and the next
  repo gets its turn. Every runner takes the fix through self-update.

**Files changed** — modified `runner/src/repo.js`, `runner/test/repo.test.js`,
`runner/README.md`, `runner/package.json` (0.48.1).
**Verification** — `npm test`: 322 pass, including a new test that fetches from a server that
accepts and never answers. The Mac's log and session show 074 running. Not seen yet:
ezysmart-web's block clearing, which happens on its first tick after 074 ends (the Mac does
reach github.com). The 10-minute ssh limit has no test.
**Deviations** — None
