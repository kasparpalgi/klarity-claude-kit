> Run with: Opus 5.5 / medium
> Machine: dell

# A `claude_usage` row with an unpriced model still stores a cost floor

## Original Requirement

[NEVER REMOVE]

> Run with: Sonnet 5 / medium

# A `claude_usage` row with an unpriced model still stores a cost floor

## Original Requirement

\[NEVER REMOVE\]

Split out of #19 (`019-unpricedCostShowsZero`). The runner now pulls LiteLLM's prices itself when a model has none. If a model is still unpriced, the card says `cost unknown`. But the `claude_usage` row still stores the priced part, which is `0` when nothing was priced. That is because the Kanban (svelte-todo-kanban) declares `cost_usd` as `NOT NULL`in three places: the Hasura migration, the D1 `real().notNull()` schema and the `recordUsage` zod `money` input. A runner that sent `null` would lose the whole row.

1. **Kanban repo:** make `claude_usage.cost_usd` nullable on both backends and in the `recordUsage` input. Sums already treat null as nothing (`?? 0`).
2. **This runner** (`src/sessionUsage.js`, after step 1 is deployed): send `cost_usd: null` when `missing` is non-empty.
3. **Backfill:** rows recorded for `claude-opus-5-5` before its price landed (2026-11-20) still say `0`. Their `usage_by_model` holds the tokens, so re-cost them from `claude_model_pricing`. One SQL update or a one-off script will do it.

*GitHub issue #22 — end the commit subject with* `(#22)`*.*

_From Kanban card `0e4dc7b4-40a3-47d9-a5ca-bbedacd872be`, moved to the agent list._

_GitHub issue #22 — end the commit subject with `(#22)`._

## Results

**Summary** — Step 2 is in place and does not wait on step 1. When a model is still unpriced, `recordUsage` sends `cost_usd: null`. If the Kanban rejects the null (its column is still `NOT NULL`), the runner re-sends the row once with the priced floor, so no row is lost before or after the Kanban deploys. Steps 1 and 3 (Kanban schema and the Opus 5.5 backfill) belong to svelte-todo-kanban. They are filed there as Backlog task `.claude/todo/270-nullableUsageCost.md` (commit f905644): it is two production migrations, including a D1 table rebuild, plus a data fix — one session in its own repo.

**Files changed** — modified `plugins/dev-kit/runner/src/sessionUsage.js`, `test/sessionUsage.test.js`, `README.md`, `package.json` (0.40.3 → 0.40.4). Created svelte-todo-kanban `.claude/todo/270-nullableUsageCost.md`.

**Verification** — `npm test`: 269/269 pass, including a new test for both the null row and the floor fallback.

**Deviations** — Did not edit the Kanban repo's schema or run the backfill from here; filed them as task 270 in that repo instead. Added the null → floor fallback, so the runner change can ship before the Kanban migration.
