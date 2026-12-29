> Run with: Sonnet 5.6 / medium

# Prune old test browsers, and fix the suites that fail for other reasons

## Original Requirement

"use the installed Google Chrome for Playwright and Vitest browser tests everywhere" (follow-up of the change made in 14 other repos on 2026-12-30).

## Analysis

14 repos now use the installed Chrome. `tektok-app` and `ezysmart-web` still need revision 1228 and
`komponent-app` 1243; each has its own `testsUseInstalledChrome` task. `prune-browsers.sh --yes`
keeps only the newest revision, so it would break those three until their tasks are done.

Suites that failed on the MateBook on 2026-12-30, before the Chrome change or identically on the bundled Chromium:

- `e-stonia`: 5 of 19 component tests fail
- `renlog-metsa`: `algus/page.svelte.spec.ts` finds no h1
- `ostutark_v2`: e2e gets connection refused from the preview server on 4173
- `estonian-book-to-audiobook`: `e2e/app.spec.ts` line 32, no request body was captured
- `raamatu-aasta`: the build fails in rollup, so e2e never starts
- `customers/ausmang`: the build refuses Node 26 and wants 18, 20 or 22
- `life-effect-front`: `playwright.config.ts` calls a `build` script that `package.json` does not have
- `web-horario`: `npm run test:e2e` finds no tests

## Implementation Plan

1. When the three tasks are done, run `prune-browsers.sh` and then `--yes` on each Linux machine.
2. File one task per red suite in its own repo; do not fix them all in one session.

## Acceptance criteria

- [ ] Each Linux machine keeps at most one revision per browser family
- [ ] Each red suite above is green or has its own task file

_GitHub issue #66 — end the commit subject with `(#66)`._
