> Run with: Opus 5.5 / high
> Machine: karel

# Can't scroll

## Original Requirement

[NEVER REMOVE]

(when task finished, maybe also when not finished) I can see on all devices on browser only the last message part and if I try to scroll more up then can't scroll

_From Kanban card `bb89255f-8ec0-4bd0-aa8a-9f5f8c21bcf6`, moved to the agent list._

_GitHub issue #35 — end the commit subject with `(#35)`._

## Results

**Summary** — The cause was Claude's fullscreen renderer, not the relay. karel and the Mac set
`"tui": "fullscreen"` in `~/.claude/settings.json`. That renderer draws on the terminal's
alternate screen, which has no scrollback. herdr kept only the visible rows of a runner pane:
`herdr pane read <pane> --source recent --lines 2000` on this run's own pane returned 40
lines, the same as `--source visible`. The relay's terminal view shows what herdr holds, so
it showed the last screen and nothing above it, on every device.

The runner already starts each session with `--settings ~/.kanban-runner/session.json`. That
file now also sets `tui: "default"`. A `--settings` file outranks the user setting, so runner
panes use the classic renderer and keep a real scrollback. The relay shows up to its
**Terminal History** setting of it (1000 lines by default). Sessions you start yourself still
follow your own setting: run `/tui default` in one to scroll it from the phone. The trade-off
is that classic is the renderer that can flicker on redraws. The redial flicker from #11 is
separate, and turning Resize Session off still helps with it.

The fix applies on each machine's next runner restart. A push to `main` restarts the runner
by itself.

**Files changed**

- modified `plugins/dev-kit/runner/src/run.js`: `tui: "default"` in `SESSION_SETTINGS`.
  Prettier also re-joined one unrelated line.
- modified `plugins/dev-kit/runner/README.md`: a *Scrolling up in the terminal view* paragraph
  under Visible mode
- modified `plugins/dev-kit/runner/package.json`: 0.40.4 → 0.40.5

**Verification**

- [x] Repro: this task's fullscreen pane had 40 readable lines (`recent`) against 40 visible.
- [x] Fix: I started a scratch herdr tab with `claude --model haiku --settings <file with
  tui:default>` and asked for the numbers 1–120. The pane then had 163 readable lines against
  39 visible, and all 120 numbers were in scrollback. I closed the tab afterwards.
- [x] `npm test`: 269/269 pass
- [x] `claude plugin validate ./plugins/dev-kit`: passed
- [ ] Not tested by scrolling in the phone browser. The relay reads the same herdr scrollback
  (its Terminal History setting), but a person has to confirm it there.

**Deviations** — None
