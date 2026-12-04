> Run with: Opus 5.5 / medium

# Stranded-card check used up the Kanban's D1 reads

## Original Requirement

[NEVER REMOVE]

(From a todzz.eu outage: D1 over the Free plan's daily read limit, every query failing.)

maybe something else is possible to implement instead polling? if no then increase a bit
poll seconds... don't want paid but something can be moved also to oracle free

## Results

**Summary** — `warnStranded` (#40) asked the board about every draft's two paths on every
tick, for every repo, on every runner: 42,855 `cards` calls and 4.25M D1 rows read in the
day it shipped, 85 % of todzz's 5M Free allowance. Each repo now asks at most every
`strandedMinutes` (default 15). A stranded card is hours old, so 15 minutes loses nothing,
and the "second sighting" rule now means two checks 15 minutes apart, not 20 seconds.

**Files changed**
- `runner/src/stranded.js`: per-repo `nextAsk`; `everyMs` / `now` in the deps
- `runner/src/run.js`: passes `cfg.strandedMinutes`
- `runner/src/config.js`, `config.example.json`, `README.md`: `strandedMinutes` (default 15)
- `runner/test/stranded.test.js`: throttle test
- `runner/package.json`: 0.41.0 → 0.41.1

**Verification** — `npm test` in `runner/`: 274/274 pass, the new throttle test included.

**Related** — svelte-todo-kanban #277: the 30 s app poll stops counting a board's cards
(runner writes now stamp `boards.changed_at`).
