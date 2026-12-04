> Run with: Opus 5.5 / xhigh
> Machine: mac

# Text align

## Original Requirement

[NEVER REMOVE]

Text align still bad on herdr. See past TODO tasks related to it and also see in Github I created issue that got response regarding it.

_From Kanban card `7eb906fb-4554-4629-ab72-17cd131def8a`, moved to the agent list._

_GitHub issue #41 — end the commit subject with `(#41)`._

## Results

**Summary** — The runner does not cause it. It comes from the relay app's **Resize Session**
(relay issue #60), in one case that nobody had pinned down. The app sets the pane's terminal
to as many columns as the device's terminal view shows, up to 240. Neither the app nor the
relay caps that at the pane's real width. herdr's grid stays at the pane's own width: 119
columns on every runner pane (Mac, karel, dell, tservo, karel2, all 120×40). So:

- **Device narrower than 119 columns** (an upright phone at normal text size): Claude draws
  narrow lines, each fits, and the text is aligned. This is why #4 "fixed itself" when the
  phone's text went from small to regular.
- **Device wider than 119 columns** (a desktop browser, a tablet, a phone in landscape or
  with small text): Claude draws lines wider than herdr's grid, and every line wraps. Tails
  land on the next row and borders fall off the edge. That is the
  `herdr_unreadable_text.png` pattern from boilerplate #52.

It is still happening. The Mac's relay took a lease on task 040's pane today and dropped it at
14:55 when the runner closed the pane. So at least one device still has Resize Session on.
The setting is stored per browser and per app address (`localStorage`), and it is **on
wherever it was never saved**. A new browser, cleared site data, or another copy of the app
(`herdr.servicehost.io`, or a relay's own copy such as `relay-mate…`) starts with it on again.
The #60 replies (0cv: "an option to disable"; the triage: "switch it off on each phone")
cover the off switch only. Upstream HEAD (`f1c8383`, today) still has no cap: the app
measures up to `MAX_PANE_SIZE_COLUMNS` = 240, and the relay's `leaseTargetLocked` applies the
narrowest lease with no upper bound. The relay has no server-side switch either:
`pane_size_opt_in` is always advertised on a TUI relay.

**What you need to do** (why BLOCKED)

1. On every **desktop browser and tablet** (and any phone used in landscape or with small
   text): **Settings → Terminal → Resize Session → off**. Do it in each app address you
   open. With it off, the view keeps the pane's 119 columns and scrolls sideways, which a
   desktop window shows whole anyway. An upright phone can keep it on.
2. Text that was drawn while a wide lease held stays wrapped in that pane's scrollback:
   herdr does not reflow its grid. What Claude draws after the switch is aligned.
3. If you agree, open a new upstream issue at https://github.com/0cv/herdr-mobile-relay/issues
   (#60 is closed). I did not post it for you. Draft:
   > **Resize Session can lease a width wider than the herdr pane, so every line wraps.**
   > TUI relay 0.25.1–0.28.0 (checked at `f1c8383`). The app leases `measuredPaneColumns()`,
   > up to `MAX_PANE_SIZE_COLUMNS` (240). `leaseTargetLocked` applies the narrowest lease
   > with no upper bound at the pane's own width. herdr keeps its grid at the layout width
   > (119 columns for a detached 120-wide pane). On a desktop browser or tablet the agent draws
   > 160+ column lines into that grid, and every line wraps, on the phone and on the desktop.
   > Narrower leases are fine, because the lines still fit. To reproduce: run
   > `stty -f /dev/ttysN cols 160` on a pane's TTY from outside herdr, print a frame as wide
   > as `tput cols`, then `herdr pane read <pane> --source visible`. Every row has wrapped.
   > At `cols 50` the frame is intact. Suggested fix: never lease wider than the pane. In
   > the relay, `want.columns = min(narrowest, baseline.columns)` (and the same for rows).
   > Or in the app, cap the measured columns at the frame's width. `Acquire` already returns
   > the applied size, so the app would just use the smaller width it gets.

**Files changed**

- modified `plugins/dev-kit/runner/README.md`: a *Misaligned text* paragraph in Visible mode
- renamed this file to `-BLOCKED.md`, with this Results section

**Verification**

- [x] Repro on the Mac, in a scratch herdr tab (closed afterwards). The PTY was set to 160
  columns behind herdr, whose grid has 119. A 160-wide frame came back from `herdr pane read`
  with every row wrapped and its border on the next line. At 50 columns the frame was intact.
  The tab was set back to 119 and closed.
- [x] Read the relay source at upstream HEAD `f1c8383`: `TerminalView.svelte`
  `measuredPaneColumns`, `config.ts` `MAX_PANE_SIZE_COLUMNS`, `pane-size-lease.svelte.ts`,
  `panesize/manager.go` `Acquire`/`leaseTargetLocked`/`observeLocked`, `app/connection.go`
  (capabilities), and `preferences.ts` `readTerminalResizeSession` (`localStorage`, on when unset).
- [x] Pane sizes over SSH: Mac, karel, dell, tservo and karel2 are all 120×40 on herdr 0.9.5.
  mate was unreachable (network unreachable).
- [x] Mac relay log: leases on runner panes up to today 14:55. The log does not record
  the leased width.
- [x] `npm test`: 274/274 pass. Only the README changed.
- [ ] Not tried on a device. Which device holds the wide lease is not in the logs.

**Deviations** — No runner code change, so no version bump: the misalignment is in the
third-party relay app. Nothing in the runner can cap the width without fighting the relay's
10 s lease renewal. The upstream issue is drafted, not posted.
