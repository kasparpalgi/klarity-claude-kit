> Run with: Opus 5.5 / medium
> Machine: dell

# Fix

## Original Requirement

[NEVER REMOVE]

Task file back to draft: doc/todo/[035-tony.md](http://035-tony.md) (#35)

Kaspar PalgiDec 9, 2026

⏳ Waiting on mac since 16:02 · repo blocked: dirty working tree — leads/.DS_Store

Kaspar PalgiDec 9, 2026

Task file ready: doc/todo/[035-tony-TODO.md](http://035-tony-TODO.md) (#35)

_From Kanban card `be40705f-cc71-4c08-9629-156d90a49919`, moved to the agent list._

_GitHub issue #43 — end the commit subject with `(#43)`._

## Results

**Summary** — The card reported repo `tony` (#35) blocked on the mac by `leads/.DS_Store`, an untracked Finder file. The runner already ignored macOS `._*` sidecars as dirt; `dirtyPaths()` now also ignores untracked `.DS_Store` and `Thumbs.db` at any depth, so OS junk can no longer park a repo's queue. Tracked files with those names still count.
**Files changed** — modified `plugins/dev-kit/runner/src/repo.js`, `test/repo.test.js`, `README.md` (Guards table), `package.json` (0.41.2 → 0.41.3).
**Verification** — `npm test`: 276/276 pass. `claude plugin validate ./plugins/dev-kit`: passed.
**Deviations** — None. The tony repo itself is unblocked by this fix on the mac's next self-update; no change made there.
