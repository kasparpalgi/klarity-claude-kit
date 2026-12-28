/**
 * Keep the installed dev-kit plugin as new as the runner's own checkout.
 *
 * `/todo` runs from the *installed* plugin, which `selfUpdate.js` does not touch: dell
 * ran the 0.20.0 skill for two months while the repo was at 0.26.1, so `> Plan first`
 * did nothing there (#64). Only the user-level install counts: it is the one a session
 * loads even where a project-level one exists, and every worktree falls back on it.
 */

import { execFile } from "node:child_process";
import { readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { promisify } from "node:util";

const run = promisify(execFile);
const PLUGIN = "dev-kit@klarity";
const MANIFEST = new URL("../../.claude-plugin/plugin.json", import.meta.url);
const OPTS = {
  cwd: tmpdir(),
  timeout: 120_000,
  env: { ...process.env, GIT_TERMINAL_PROMPT: "0" },
};

/** `{ installed, current }`; `installed` is null without a user-level install. */
export async function pluginVersions(exec = run) {
  const { stdout } = await exec("claude", ["plugin", "list", "--json"], OPTS);
  const mine = JSON.parse(stdout).find(
    (p) => p.id === PLUGIN && p.scope === "user",
  );
  return {
    installed: mine?.version ?? null,
    current: JSON.parse(readFileSync(MANIFEST, "utf8")).version,
  };
}

const behind = ({ installed, current }) =>
  !installed ||
  current.localeCompare(installed, undefined, { numeric: true }) > 0;

/** Returns a log line when it updated, null when current; throws when it could not. */
export async function updatePlugin(exec = run) {
  const before = await pluginVersions(exec);
  if (!behind(before)) return null;
  if (!before.installed)
    throw new Error(
      `not installed for this user, run: claude plugin install ${PLUGIN}`,
    );
  await exec("claude", ["plugin", "marketplace", "update", "klarity"], OPTS);
  // Without --scope it updates only the project install of the folder it runs in.
  await exec("claude", ["plugin", "update", PLUGIN, "--scope", "user"], OPTS);
  const after = await pluginVersions(exec);
  if (behind(after))
    throw new Error(`still ${after.installed}, current is ${after.current}`);
  return `↻ dev-kit plugin updated ${before.installed} → ${after.installed}`;
}

/** The `--check` line. */
export async function pluginLine(exec = run) {
  try {
    const v = await pluginVersions(exec);
    return `plugin: dev-kit ${v.installed ?? "NOT"} installed, ${v.current} current${behind(v) ? " — BEHIND" : ""}`;
  } catch (err) {
    return `plugin: could not read the version — ${err.message}`;
  }
}
