> Run with: Opus 5.6 / medium
> Machine: mate

# The runners stop asking the Kanban for stranded cards

## Original Requirement

[NEVER REMOVE]

Kaspar, on whether to run the stuck-card check every 60 minutes instead of 15 (svelte-todo-kanban#292):
"Yes 60 but first think if that has to be there at all or move to another Cloudfare account, Vercel,
Karel somewhere else. Remember: Things shall be modular anyway so multiusable preferrably by multiple
projects, hosted separate etc."

## Results

Removed: `src/stranded.js`, `src/requeue.js`, their tests and `strandedMinutes` (an old
`config.json` that still has it is fine). Runner 0.55.0.

- It never healed a card in any journal we have (dell since 10 Nov, karel since 25 Dec, mate since
  21 Dec). It pinged 15 times, 14 of them on its first day; the last was on 11 Dec, before the Kanban
  wrote the task file on its server (27 Dec).
- Each runner asked for each of its ~27 repos every 15 minutes, up to about 7,800 requests a day.
- The Kanban knows which cards lack a file without asking anyone. It now looks once an hour with one
  query over all boards and writes the missing file itself (`src/lib/server/taskSync/stuck.ts`).
