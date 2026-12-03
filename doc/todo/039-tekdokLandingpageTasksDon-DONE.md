> Run with: Opus 5.5 / medium
> Machine: mac

# TekDok landingpage tasks don't pick up

## Original Requirement

[NEVER REMOVE]

Moved many of them to TODO and none of them have picked up why? Fix so in future won't happen. Also, in Kanban board make Opus 5.5 and MEdium the default selected not Auto

_From Kanban card `d69721e3-1215-430e-9046-4e880ce831cf`, moved to the agent list._

_GitHub issue #39 — end the commit subject with `(#39)`._

## Results

**Summary**

Nothing was wrong with picking up. The TekDok cards sat in TODO because their files were in states
no runner treats as queued:

| Card | File on origin | Why it never ran |
| ---- | -------------- | ---------------- |
| 066, 067 | `066-emails.md`, `067-contactFormSpam.md` | Done on 2026-11-26, but the agent renamed `-TODO` back to the bare draft name, not `-DONE`. Neither queued nor finished, so the card never left TODO |
| 076, 077 | `…-PARTIAL.md` | Ran today. The agent made up a `-PARTIAL` ending, so the card stayed in TODO |
| 060, 070 | suffixless drafts | Moved to TODO, but the server never wrote a `-TODO` file (no `from Kanban` commit). Cause unknown: no Cloudflare access from here. Filed as 040 |

069, 075 and 076/077 were picked up within minutes of being moved. The Mac was busy with
tektok-app 603, so another machine ran them.

Fixes:
- **Runner** (`adoptOffScript`): when a run ends clean on a name it does not know (`<stem>.md`,
  `<stem>-WORD.md`), it renames the file `-BLOCKED` and commits. The card then leaves TODO for a
  person to check.
- **`/todo` skill**: one line saying no other ending exists.
- **tekdok-landing** `756f868`: renamed 066 and 067 to `-DONE`, and 076 and 077 to `-BLOCKED`
  (both wait on the owner). The runner's `reconcileCards` moves their cards on its next tick.
- **Kanban** svelte-todo-kanban `38b9302`: `createTodo` now creates every new card as Opus 5.5 /
  medium, not Auto. Cards that already exist keep their setting.

**For you:** move cards 060 and 070 out of TODO and back in to queue them.

**Files changed**
- Modified: `plugins/dev-kit/runner/src/repo.js`, `src/run.js`, `test/repo.test.js`,
  `runner/README.md` (guards table), `runner/package.json` (0.40.7),
  `skills/todo/SKILL.md`, `.claude-plugin/plugin.json` (0.26.1)
- Created: `doc/todo/040-agentListCardWithoutTodo.md` (Backlog follow-up)
- Other repos: tekdok-landing `756f868`; svelte-todo-kanban `38b9302` (`ops/d1/todos.ts` and its
  test, version 0.53.0)

**Verification**
- [x] runner `npm test`: 270/270 pass, including the new `adoptOffScript` test
- [x] `claude plugin validate ./plugins/dev-kit`: passed
- [x] svelte-todo-kanban: `npm run check` is clean and the server and client unit tests pass
  (600 and 90). E2E: 31 of 32 pass. `todo-drag-reorder` also fails without this change.

**Deviations**
- The Kanban default is set server-side when a card is created, not in the dropdown, so the
  runner's `> Run with:` line matches what the card shows.

