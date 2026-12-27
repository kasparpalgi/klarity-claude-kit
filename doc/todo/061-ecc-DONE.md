> Run with: Opus 5.6 / xhigh
> Machine: dell

# ECC

## Original Requirement

[NEVER REMOVE]

Worth adding to some or all repos? <https://github.com/affaan-m/ECC>

_From Kanban card `1d9066ec-17e7-4c4a-ae33-baffd309159b`, moved to the agent list._

_GitHub issue #61 — end the commit subject with `(#61)`._

## Results

**Summary** — No. Don't add ECC to any repo, neither the whole plugin nor single skills from it. Nothing was installed or changed. I checked version 2.2.3 (`88e768f`, 23 Dec 2026).

ECC is a real, busy project: MIT licence, 330k stars, 329 skills, 72 agents, 99 commands. It doesn't suit us, for four reasons:

1. **It costs too much context.** `claude plugin details` projects about 35,300 tokens added to every session. `dev-kit` adds about 360, `stripe` 2,150, `vercel` 5,650. The skill list on dell is already cut short to fit, so 428 more entries would make it harder for Claude to find ours.
2. **Its hooks would get in the way of unattended runs.** They are on by default. GateGuard refuses the first edit of a file until Claude has answered questions about it, with some exemptions, and I found no exemption for unattended runs. Another hook refuses any edit to an existing ESLint or Prettier config. ECC can switch hooks off, but the token cost stays.
3. **It has nothing specific to our stack.** No skill or agent covers SvelteKit, Hasura, Tauri or Capacitor. Svelte appears only as a file pattern in seven general web rules, and Drizzle in one migrations skill. Most of the rest is for other stacks and trades (Django, Spring, Kotlin, homelab, customs).
4. **We already have the useful parts.**

| ECC                                   | What we use now                                 |
| ------------------------------------- | ----------------------------------------------- |
| `plan`, `verification-loop`           | `/plan`, `/verify`                              |
| `search-first`, `exa-search`          | `research-first` and the Exa MCP in `dev-kit`   |
| `code-review`, `security-review`      | The same commands, built into Claude Code       |
| Session memory, "instincts"           | Claude Code's own memory and `doc/todo/`        |
| Cost tracker                          | The runner's usage tracking                     |
| Format-on-stop hook                   | The Prettier hook in `dev-kit`                  |

The closest to useful were `database-migrations` and `postgres-patterns`, for the repos on Postgres. They are sound but general advice that Claude mostly knows already. If a migration ever goes wrong, copy the one relevant rule into that repo's `CLAUDE.md`.

**Two things I noticed, not changed**

- `vercel` and `stripe` are switched on for every repo on dell, about 7,800 tokens a session together. `tektok-app` already switches `vercel` off in its `.claude/settings.json`. Doing the same wherever they aren't used would save more than anything in ECC.
- `svelte/no-navigation-without-resolve` is switched off in the ESLint config of `food-recipes`, `tekdok-landing` and `web-horario`. If that wasn't intended, one line in `/verify` ("fix the code, don't switch the rule off") covers what ECC's config hook does.

**Files changed** — this file only

**Verification**

- Token figures: `claude plugin details`, with ECC installed in a temporary config folder that I then deleted. They are Claude Code's estimates.
- Hooks, skills and stack coverage: read and searched in a clone of the repo. I never started a session with ECC on, so the hook behaviour comes from its code and docs, not from a test.
- `npm test` not run: no code changed.

**Deviations** — None. No version bump, as no skill, hook or runner code changed.
