# dev-kit

Shared Claude Code workflow, so `/todo` and friends live in **one place** instead of being
copy-pasted into every repo.

## Install (once per machine)

```bash
claude plugin marketplace add ~/Documents/GitHub/svelte-hasura-boilerplate
claude plugin install dev-kit@klarity
```

Or from GitHub, so other machines get it too:

```bash
claude plugin marketplace add <your-gh-user>/svelte-hasura-boilerplate
claude plugin install dev-kit@klarity
```

Update everywhere: edit the skills here, bump `version` in `.claude-plugin/plugin.json`,
push. Other projects pick it up on `/plugin` update — no per-repo copies to keep in sync.

## Skills

| Skill              | Invoked   | Purpose                                              |
| ------------------ | --------- | ---------------------------------------------------- |
| `/todo <n>`        | by you    | Run a numbered task from `doc/todo/`                 |
| `/plan <request>`  | by you    | Write a new numbered task file, don't build          |
| `/verify`          | by you    | Run the project's verification chain                 |
| `/cross-review`    | by you    | Pipe diff to a second-vendor AI for independent bugs |
| `research-first`   | by Claude | Look up docs before coding against an unfamiliar API |
| `debug`            | by Claude | Root cause before fix (from superpowers)             |

Three human checkpoints: **spec** (`/plan` → draft → TODO), **plan**, **code** (Review).
`/plan` gives every task an `## Acceptance criteria` checklist, and `/todo` ticks each
item in Results with its evidence. The plan checkpoint is opt-in: a `> Plan first` line
under `> Run with:` (the card's *Plan first* box writes it) makes the first run write
`## Plan` and end `-BLOCKED`. Comment on the card and move it back to approve; the second
run builds the plan, with your comments in `## Card comments`.

A `> Sessions: multi` or `> Sessions: possibly multi` line (the card's *Agent Sessions* dropdown)
marks a task bigger than one session: `/todo` ships a first part, files Backlog follow-ups and
ends Results with **Next**, what to run next. It budgets 200k tokens of context a session and
starts nothing new past 250k. No per-length figures exist for Opus 5.6 yet (December 2026); the
numbers come from its predecessors. [Opus 5](https://www.boolean.ai/blog/context-rot-quantified)
passed 50% of coding tasks with an empty context and 40% with 250k tokens of related context.
[Opus 5.5](https://www.dashecorp.com/codi-e/context-rot-opus-5-5/) scored 90.6% on multi-hop
reasoning up to 128k tokens and 66.8% from 256k to 1M.

## MCP servers

`.mcp.json` ships the hosted [Exa](https://exa.ai) MCP (`web_search_exa`, `web_fetch_exa`)
to every repo that has dev-kit enabled. Keyless and free (rate-limited); run `/mcp` → exa →
authenticate to use your own Exa plan instead.

## Parallel worktrees (tmux layout)

Run N independent Claude agents on the same repo without branch conflicts:

```bash
# Create worktrees — one per agent, each on its own branch
git worktree add ../my-repo-feat1 -b feat/agent-1
git worktree add ../my-repo-feat2 -b feat/agent-2

# tmux: one pane per worktree + one reviewer pane
tmux new-session -s dev \; \
  send-keys "cd ../my-repo-feat1 && claude" Enter \; \
  split-window -h \; send-keys "cd ../my-repo-feat2 && claude" Enter \; \
  split-window -v \; send-keys "cd <main-repo> && claude" Enter
```

The reviewer pane starts in the main repo and is read-only — no two agents touch the same
file. Clean up: `git worktree remove ../my-repo-feat1 --force`.

## Runner

`runner/` is a small Node service (no dependencies) that watches a Kanban board and runs
`/todo` for you: move a card to **TODO** and it writes the task file and executes it in the
matching repo, then reports back on the card. See [`runner/README.md`](runner/README.md).
It ships here because it is the same cross-project workflow the skills describe — it is not
loaded by Claude Code, you start it yourself.

## One Chrome for every repo

There is already only one. Neither Puppeteer nor Playwright downloads a browser into
`node_modules` — each keeps a single machine-wide cache that every project shares:

| Tool                                     | Cache                                                                      |
| ---------------------------------------- | -------------------------------------------------------------------------- |
| Puppeteer (chrome-devtools-mcp, Repomix) | `~/.cache/puppeteer`                                                       |
| Playwright (`npm run test:e2e`)          | macOS `~/Library/Caches/ms-playwright`, Linux `~/.cache/ms-playwright`     |

What actually eats the disk is **revisions, not repos**: every tool upgrade pins a new
browser build and never deletes the one before it, so the cache grows ~400 MB a bump.
Adding a repo costs nothing; not upgrading for a year costs a gigabyte.

```bash
bin/prune-browsers.sh          # what would go
bin/prune-browsers.sh --yes    # keep only the newest revision of each
```

Cheaper still — don't download at all. Playwright drives the Google Chrome already
installed when the config says so, and then `npx playwright install` is unnecessary:

```ts
// playwright.config.ts
use: { channel: 'chrome' }

// vite.config.ts, component tests — Vitest 4
provider: playwright({ launchOptions: { channel: 'chrome' } })

// vite.config.ts, component tests — Vitest 3 (first line of the file:
// /// <reference types="@vitest/browser/providers/playwright" />)
instances: [{ browser: 'chromium', launch: { channel: 'chrome' } }]
```

## Hooks

`PostToolUse` runs `prettier --write` on each `.svelte/.ts/.js/.css` file Claude writes.
Deterministic, costs no tokens, and keeps the "no global `prettier --write .`" rule intact.

## Local development

```bash
claude --plugin-dir ./plugins/dev-kit    # load without installing
/reload-plugins                          # after edits
claude plugin validate ./plugins/dev-kit
```
