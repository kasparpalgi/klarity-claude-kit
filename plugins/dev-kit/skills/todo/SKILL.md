---
name: todo
description: Open and execute a numbered task file from doc/todo/ — the markdown prompt+outcome log. Use when the user types /todo <number> or asks to run a numbered task.
argument-hint: '[number]'
disable-model-invocation: true
---

# Run task `$ARGUMENTS[0]`

The `doc/todo/` folder is the prompt history: one markdown file per request, holding the
original prompt at the top and the outcome at the bottom. Never rewrite the top part.

**The rename is the state.** The runner reads the filename, not your reply: a file still
called `-TODO.md` means "not finished", so it re-runs the task, hits the same ending, and
parks it as stuck — a dead queue slot. There are exactly two endings, and `-TODO.md` is
neither of them:

- **`-DONE.md`** — the work is finished, or there was nothing to do.
- **`-BLOCKED.md`** — you did every part you could and a *person* has to do the rest (design
  an asset, buy an account, make a call only they can make). This is a finished run, not a
  failure: the runner pushes it and moves the card to Review like any other.

However this run ends, you finish by appending `## Results` and renaming the file (step 6).
No exit skips that.

## 1. Load

Find the task folder: use `.claude/todo/` if it exists, otherwise `doc/todo/`.
Find the file whose name starts with `$ARGUMENTS[0]` in that folder. Read it.

**A retry.** Anything after the number in `$ARGUMENTS` comes from the runner: it says how
the last attempt at this task ended, meaning the reason, the stash commit holding its
uncommitted work, and its transcript. Start from that state. Look at the stash
(`git stash show -p <sha>`, then `git stash apply <sha>` if it is worth keeping) before
redoing any work, and open the transcript only when the reason is unclear. Do not copy the
note into the task file: editing the file resets the runner's attempt count.

**`> Plan first`** among the header lines (under `> Run with:`) means a person wants to
approve the plan before any code exists:

- **No `## Plan` section yet** → this is the planning run. Read the code, then append
  `## Plan`: the approach, the files you will touch, the acceptance criteria you will
  check, and any question only they can answer. Change nothing else — no code, no
  version bump. Go to step 6 and end **`-BLOCKED.md`**, Results saying "approve the plan:
  comment on the card, then move it back to the agent list".
- **`## Plan` already there** → the person moved the card back, which is the approval.
  Build that plan; `## Card comments` at the bottom holds their review, and where it
  disagrees with the plan, the comments win. Then carry on from step 2 as usual.

**`> Sessions:`** among the header lines is how big the person thinks the task is. No line
means one session. With `> Plan first` too, `## Plan` says which part each session builds.

- **`multi`** → it is bigger than one session: do not try to finish it. Build the first part
  that works, verifies and ships by itself, as much as fits the budget below, and write the
  rest as follow-up files (step 2).
- **`possibly multi`** → you decide, after reading the code and before writing any: finish it
  whole if it fits the budget, else treat it as `multi`. Results says which, and why.

**The budget** is context, because answers get worse long before the window is full. Plan the
session for 200k tokens (20% of a 1M window) and start no new part past 250k (25%); on a
200k-token model, 80k and 100k. Nothing tells you your usage, so measure it before each part:

```bash
grep -ho '"input_tokens":[0-9]*,"cache_creation_input_tokens":[0-9]*,"cache_read_input_tokens":[0-9]*' \
  ~/.claude/projects/*/"$CLAUDE_CODE_SESSION_ID".jsonl | tail -1 | awk -F'[:,]' '{print $2+$4+$6}'
```

## 2. Classify

| The file is…                                        | Do this                                                                                                                                                                                                                 |
| --------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A concrete, actionable task                         | Execute it (step 3 onward)                                                                                                                                                                                              |
| Planning / open questions / bigger than one session | Answer the questions in the file, then split the rest into **follow-up files** (see below). Do a reasonable slice of real work this session. Steps 3–6 apply only to the slice you actually built. |
| Already done, obsolete, or impossible               | Do **not** just stop and explain. Skip to step 6: a `## Results` section saying what you found — naming the commit that already did it, if there is one — and the rename. |

**Follow-up files go to the Backlog, never straight back into the queue.** A file named
`NNN-slug-TODO.md` is a live queue slot: the runner runs it on the very next tick. So the
work *you* build this session is what earns a `-TODO.md`/`-DONE.md` pair — everything you
split out for *later* is a follow-up, and a follow-up is named `NNN-slug.md` **with no
suffix at all**. The runner files each suffixless `NNN-slug.md` you add as a card in the
Kanban **Backlog** column, where a human triages it — it is never auto-run. Naming a
follow-up `-TODO.md` is the bug that makes the runner chew through a dozen unreviewed tasks
back-to-back; do not do it. (A human queues a task deliberately with `/plan`, which is why
`/plan` output *is* a `-TODO.md`.)

Every task file you create starts with a frontmatter line naming the model and effort:
`> Run with: Opus 5 / high` — hard architecture; `Sonnet 5 / medium` — normal features;
`Haiku 4.5 / low` — mechanical edits. The version is honoured exactly, so `Sonnet 4.6`
runs Sonnet 4.6; effort is any of low, medium, high, xhigh, max. Size each file to one
session, and make it stand alone, since the next session starts empty: what is already built
(files, commit), what is left, the decisions made. A follow-up carries the original request but **no `_From Kanban card …_` line** —
it gets its own fresh Backlog card, so copying the parent's card id would misfile it.

## 3. Build

- Golden rule: **simplicity is GENIUS.** Files ~100 lines, 200 max.
- Research before writing unfamiliar API code — see the `research-first` skill.
- Follow the project's own conventions skills (they auto-load from `paths`).
- **A step in a web UI** (a cloud console, a dashboard, a store page) is yours, not a human
  step: do it in the user's Chrome with Claude in Chrome (read the `chrome-browser` skill first).
  The user is already signed in there; ask only for a password or a payment. If the
  `mcp__claude-in-chrome__*` tools are missing (the session started before the extension
  connected), run that step in a fresh session, which picks the browser up:
  `claude -p --chrome --allowedTools "mcp__claude-in-chrome__*" Read ToolSearch < steps.txt`
  with numbered steps and the exact values to report back. Only if it says no browser is
  connected does it go into the human todo.

## 4. Simplify pass

Re-read your own diff with a cold eye. You almost certainly over-built something —
LLMs do it nearly every time. Cut it now. If context is running out, file a follow-up
task instead of leaving the complexity in — a suffixless `NNN-slug.md` Backlog file (see
step 2), not a `-TODO.md`, so it waits for a human instead of running itself next tick.

## 5. Verify

Run `/verify` (or the `verify` skill). Only the checks that match what you changed.

## 6. Log the outcome — every exit path ends here

Append to the task file:

```markdown
## Results

**Summary** — what got built
**Files changed** — created / modified / deleted
**Verification** — status of each check
**Acceptance criteria** — every `- [ ]` from the file's `## Acceptance criteria`, ticked
`- [x]` with its evidence (test name, command output, screenshot path), or left `- [ ]`
with why not
**Deviations** — changes from the plan, or "None"
**Next** — only if you wrote follow-ups: their file names in the order to run them, the first
one marked "run this next", and what each needs before it can start
```

Results is posted on the card, so **Next** is how the person learns which Backlog card to move
to the agent list. Repeat it in your final message.

Leave the criteria list at the top as written; the ticked copy lives in Results. A file
with no `## Acceptance criteria` (older tasks, cards) skips that line.

**Never skip this step**, including on the exits that do not feel like finishing:

| How the run ended                    | Rename to  | Results says                                          |
| ------------------------------------ | ---------- | ----------------------------------------------------- |
| You built it                         | `-DONE.md` | what you built                                        |
| It was already done before you began | `-DONE.md` | "already complete in `<commit>`", and what you checked |
| Nothing left to build / obsolete     | `-DONE.md` | why there is nothing to do                            |
| A human must decide or act           | `-BLOCKED.md` | what you did, what is left, and exactly what you need from them |

If context is running low, write a minimal Results section
(Summary + Files changed) *first* and fill in Verification afterwards — a short Results
beats none. The runner also saves the full session transcript next to the task file as
`NNN-slug.log`, but that is a debugging aid, not a substitute for Results.

Then rename the file to describe itself: `008-aiWorkflow-DONE.md` (complete) or
`008-aiWorkflow-BLOCKED.md` (your half is done, a human owns the rest). Never leave it
`-TODO.md` — that is the one name that means "nobody has run this yet". No other
ending exists: a bare `NNN-slug.md` or a made-up `-PARTIAL.md` strands the card in TODO.

Bump `package.json` version — PATCH for fixes, MINOR for features — unless the project's
`CLAUDE.md` says CI stamps it (a pull-request repo usually does).

## 7. Ship

Only when verification is green:

```bash
git pull && git add -A && git commit -m "<conventional commit subject>" && git push origin main
```

**On a `run/<NNN>-<slug>` branch, push with `git push origin HEAD:main`.** It is the
runner's worktree for a push-to-main repo and stands in for `main` (it tracks
`origin/main`): commit there and do not switch — git refuses, `main` is checked out
elsewhere. Whatever you leave unpushed, the runner lands on `main` after you exit.

**Pull-request repos never take that push.** When the project's `CLAUDE.md` says every
change is a pull request — or the runner started you on a `todo/<NNN>-<slug>` branch in a
worktree of its own — commit on that branch (stay on it; do not switch to `main`),
`git push -u origin HEAD`, and open the PR the way the project's `CLAUDE.md` says
(`gh pr create`, a draft when it calls the change important). The renamed task file
rides in the PR, and the task is done when the PR merges, not when you exit. Whatever
you leave uncommitted, the runner commits to your branch and puts in a **draft** PR,
which then waits for a review — so commit your own work.

The task file's number **is** its GitHub issue number, and the file says so near the top
(`_GitHub issue #165_`). When it does, end the commit subject with ` (#165)` — GitHub then
shows the commit on the issue, and closing the issue shows the work:
`fix(extension): correct icon sizes (#165)`.

Respect the project `CLAUDE.md`: if it says not to commit, stop after step 6 and report.
Commit on the repo's base branch unless its `CLAUDE.md` asks for a task branch or a pull
request — then the branch and its PR are the delivery, as above.

## 8. Self-check before you claim success

Prose in step 6 is not enough — runs have ended with the task file edited, unrenamed and
uncommitted, which makes the runner pick the same number again forever. Verify all three,
in the repo you worked in:

```bash
ls <task-dir>/$ARGUMENTS[0]-*         # exactly one file, ending -DONE.md or -BLOCKED.md
git status --porcelain                # empty
git log --oneline -1                  # your commit
```

- The task file is renamed — `-DONE.md`, or `-BLOCKED.md` if a human must finish it — and
  the Results section is in it. A file still called `-TODO.md` is a failed run.
- `git status --porcelain` is empty. Leftovers in the task folder are the exact failure
  that wedged the queue; anywhere else they block every later task in that repo.
- If the project forbids committing, the tree will not be clean — say so explicitly.

If any check fails, **say so loudly in your final message** ("task file NOT renamed",
"working tree still dirty: …") instead of reporting success. A run that ends dirty is a
run that did not finish.
