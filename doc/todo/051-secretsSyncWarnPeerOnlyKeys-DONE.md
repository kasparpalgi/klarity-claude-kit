> Run with: Opus 5.5 / medium

# Secrets sync: warn before it overwrites keys only a peer has

## Original Requirement

[NEVER REMOVE]

> Run with: Sonnet 5.5 / medium

# Secrets sync: warn before it overwrites keys only a peer has

## Original Requirement

\[NEVER REMOVE\]

> yes create that followup todo

(Answer to: "the runner's secrets sync silently throws away keys added only on karel, which is how the token got lost. I can add a follow-up in the dev-kit repo (`klarity-claude-kit`) so the sync warns when that happens.")

## Background

Follow-up of food-recipes #7 (`doc/todo/007-restoreCloudflareDeployToken-DONE.md` there). A task run on karel appended `CLOUDFLARE_API_TOKEN` to karel's `.env`. On the next sweep, `syncPeer` in `plugins/dev-kit/runner/src/secrets.js` saw a different hash. It `tar`ed the Mac's `.env` over karel's, which deleted the token without a word. The sync compares whole files by sha256, so it cannot tell "the Mac's copy is newer" from "the peer added a key".

## Implementation Plan

1. In `syncPeer`, before sending a stale file, have the peer return the **key names** (never values) of each stale `.env*` file. One extra ssh call, only for stale files, e.g. `sed -nE 's/^([A-Za-z_][A-Za-z0-9_]*)=.*/\1/p'`.
2. Compare them with the local file's key names. If the peer has keys the Mac lacks, **do not overwrite that file**. Log a warning naming host, repo, file and the peer-only key names ("add them on the Mac"), and include it in `out[host]` so `reportPeers` surfaces it. Files with no peer-only keys sync as today.
3. A pure helper (`peerOnlyKeys(localText, remoteNames)`) with a unit test in `runner/test/secrets.test.js`, beside the `parseSums` / `stale` tests. Keep `secrets.js` under \~200 lines; move the helper out if needed.
4. Mention the rule in the runner README: secrets are added on the Mac; a peer-only key blocks that file's sync until the Mac has it.

Don't print, log or send any value: key names only.

## Acceptance criteria

- [ ] A peer `.env` with an extra key is left untouched, and the warning names the host, repo, file and key names (no values).
- [ ] A peer `.env` that only differs in values, or lacks keys, is still overwritten as today.
- [ ] Unit test for the helper; `npm test` passes.
- [ ] `node runner/src/secrets.js --dry-run` shows the warning in dry-run mode too.

*GitHub issue #51 — end the commit subject with* `(#51)`*.*

_From Kanban card `2c4b78e8-0c91-443e-836f-b453d1d06dfc`, moved to the agent list._

_GitHub issue #51 — end the commit subject with `(#51)`._

## Results

**Summary** — Before overwriting a stale `.env*` that exists on a peer, the sync now asks the peer (one extra ssh call, only for those files) for its **key names** via `sed`. If the peer has a key the Mac's copy lacks, that file is held back and logged every sweep: `⚠️ karel kept o/r: .env has CLOUDFLARE_API_TOKEN — add them on the Mac`. `syncSecrets` returns `{sent, held, error}` per host. Other stale files sync as before. No values are read remotely, sent or logged.

**Files changed**
- created `plugins/dev-kit/runner/src/secretKeys.js`: `keysOf`, `peerOnlyKeys`, `KEYS_SED`, `parseKeys`, `holdBack`
- created `plugins/dev-kit/runner/src/savedSecrets.js`: offboard save/restore moved out of `secrets.js` to keep it under 200 lines (198)
- modified `src/secrets.js`, `src/onboard.js`, `src/offboard.js` (imports), `test/secrets.test.js`, `test/offboard.test.js` (import), `README.md` (new rule row, module table), `package.json` → 0.48.0 (#55 had taken 0.47.0)

**Verification**
- `npm test`: 317/317 pass
- Simulated peer (a fake `ssh` on PATH running locally, two git repos, `KANBAN_RUNNER_CONFIG`): `--dry-run` and the real run both printed the warning. The peer's `.env` with `CLOUDFLARE_API_TOKEN` was left byte-identical, and `.env.local` (which only differed in values) was overwritten. The token value appeared in no output.

**Acceptance criteria**
- [x] A peer `.env` with an extra key is left untouched, and the warning names host, repo, file and key names: simulated run, `⚠️ karel kept o/r: .env has CLOUDFLARE_API_TOKEN — add them on the Mac`; test `holdBack: a file with a peer-only key is kept`
- [x] Differing values or missing keys are still overwritten: test `peerOnlyKeys` (`[]` for both); the simulated `.env.local` was overwritten
- [x] Unit tests for the helper (`peerOnlyKeys`, `parseKeys + KEYS_SED`, `holdBack`); `npm test` passes
- [x] `node src/secrets.js --dry-run` shows the warning: simulated dry run, above. This machine has no `config.json`/`peers`, so it was not run against the real fleet.

**Deviations** — `reportPeers` is unchanged. The warning goes through the sweep's `log` and comes back in `out[host].held`; there is no phone ping, because it would fire every sweep. To stay under 200 lines, save/restore moved to `savedSecrets.js`.
