> Run with: Opus 5.5 / high

# Add to projects

## Original Requirement

[NEVER REMOVE]

Add to projects that would win from it: <https://github.com/colbymchenry/codegraph>

_From Kanban card `a577b96d-11b0-4b13-895a-f9bac48a69e7`, moved to the agent list._

_GitHub issue #55 — end the commit subject with `(#55)`._

## Results

**Summary** — CodeGraph now reaches every Klarity repo that would benefit, through the runner, with nothing to install and nothing to commit into those repos. What counts as "would benefit" is measured, not a hand-kept list. CodeGraph's own benchmarks show the gain tracks how much discovery a repo needs: on a small repo it is about even, and it still costs index time plus a tool and its instructions in context. So a task's worktree with ≥ `codegraphMinFiles` (default 200) tracked source files is indexed with `npx @colbymchenry/codegraph init` before the pane opens. The session then starts with `--mcp-config` for the single `codegraph_explore` tool, which is auto-allowed via the runner's session settings. The server runs per session (`CODEGRAPH_NO_DAEMON=1`), so no daemon outlives the worktree. `.codegraph/` goes into the clone's `.git/info/exclude`, so it can never land in a commit. A failed index only logs, and the session runs as before.

Repos over the threshold today (tracked source files): tektok-app 1643, ezy-iot 938, ezysmart-web 732, svelte-todo-kanban 543, renlog-metsa 313, komponent-app 301, ezyspace-landing 276, life-effect-front 238, food-recipes 209, jassu-cap-c3 204. Below it: crucible-app, kirjanduse-selts, job, e-stonia, profitelgid, raamatu-aasta, web-horario, server, ostutark_v2, svelte-hasura-boilerplate, klarity-claude-kit and the rest.

**Files changed**
- created `plugins/dev-kit/runner/src/codegraph.js`, `plugins/dev-kit/runner/test/codegraph.test.js`
- modified `runner/src/run.js` (session args + `mcp__codegraph` allow), `runner/src/config.js` (`codegraphMinFiles`), `runner/config.example.json`, `runner/README.md` (worktree section + config row), `runner/package.json` 0.46.0 → 0.47.0

**Verification**
- `npm test`: 318/318 pass (4 new)
- `claude plugin validate ./plugins/dev-kit`: passed
- Live check on a copy of svelte-todo-kanban: `init` indexed 544 files in 17.6s (33s including the first npx download). The MCP `initialize`, `tools/list` and `codegraph_explore` calls answered. A headless `claude -p --mcp-config <generated file>` with the runner's allow rule used the tool and answered in 2 turns with 0 permission denials, and no codegraph process was left running afterwards.

**Deviations** — Not committed into each repo's `.mcp.json`: that needs a per-machine install and per-checkout index, and the runner's worktrees start without an index anyway. Interactive sessions outside the runner can opt in per machine with `npx @colbymchenry/codegraph install` + `codegraph init`.
