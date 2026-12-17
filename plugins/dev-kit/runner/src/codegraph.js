/**
 * CodeGraph (github.com/colbymchenry/codegraph) for the repos that win from it: a
 * local index of every symbol and call edge, served as one `codegraph_explore` MCP
 * tool, so the agent answers "how does X reach Y" in one call instead of a dozen
 * greps and reads. The win grows with how much discovery a repo needs, so only a
 * repo with `codegraphMinFiles` tracked source files gets it — a small one would
 * pay the index time and the tool's context for nothing (#55).
 *
 * Run through npx, so no machine needs it installed. The index lives in the
 * worktree's `.codegraph/`, kept out of git by the clone's `info/exclude` (shared
 * by every worktree), and goes with the worktree.
 */

import { execFile } from "node:child_process";
import {
  appendFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
import { homedir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { promisify } from "node:util";
import { git } from "./repo.js";

const run = promisify(execFile);
const PKG = "@colbymchenry/codegraph";
const SOURCE =
  /\.(c|cc|cpp|cs|dart|go|java|js|jsx|kt|mjs|php|py|rb|rs|svelte|swift|ts|tsx|vue)$/;

/** Tracked source files: what the agent would otherwise grep and read through. */
export const sourceCount = (files) =>
  files.filter((f) => SOURCE.test(f)).length;

/**
 * One server per session, not CodeGraph's shared daemon, which outlives the
 * session and would keep watching a worktree long after it was removed.
 */
export const MCP = {
  mcpServers: {
    codegraph: {
      type: "stdio",
      command: "npx",
      args: ["-y", PKG, "serve", "--mcp", "--no-telemetry"],
      env: { CODEGRAPH_NO_DAEMON: "1", CODEGRAPH_TELEMETRY: "0" },
    },
  },
};
const MCP_FILE = join(homedir(), ".kanban-runner", "codegraph-mcp.json");

/** `--mcp-config` args for a session in `cwd`, after indexing it — or none. */
export async function codegraphArgs(cwd, log, min) {
  if (!min) return [];
  const files = (await git(["ls-files"], cwd)).stdout.split("\n");
  if (sourceCount(files) < min) return [];
  const common = (
    await git(["rev-parse", "--git-common-dir"], cwd)
  ).stdout.trim();
  const exclude = join(resolve(cwd, common), "info", "exclude");
  if (!(
    existsSync(exclude) && readFileSync(exclude, "utf8").includes(".codegraph/")
  )) {
    mkdirSync(dirname(exclude), { recursive: true });
    appendFileSync(exclude, "\n.codegraph/\n");
  }
  // A worktree reused after a usage limit keeps its index; the server syncs it.
  if (!existsSync(join(cwd, ".codegraph", "codegraph.db"))) {
    log(`  codegraph index — the agent's pane opens after it`);
    const t0 = Date.now();
    try {
      await run("npx", ["-y", PKG, "init", "--yes"], {
        cwd,
        timeout: 10 * 60_000,
        maxBuffer: 1 << 24,
        env: { ...process.env, CODEGRAPH_TELEMETRY: "0" },
      });
    } catch (err) {
      log(
        `  codegraph index failed, running without it: ${err.message.split("\n")[0]}`,
      );
      return [];
    }
    log(`  codegraph index took ${Math.round((Date.now() - t0) / 1000)}s`);
  }
  writeFileSync(MCP_FILE, JSON.stringify(MCP));
  return ["--mcp-config", MCP_FILE];
}
