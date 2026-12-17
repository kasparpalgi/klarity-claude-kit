import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { MCP, codegraphArgs, sourceCount } from "../src/codegraph.js";

const repo = (files) => {
  const dir = mkdtempSync(join(tmpdir(), "cg-"));
  const git = (...a) => execFileSync("git", a, { cwd: dir });
  git("init", "-q");
  for (const f of files) writeFileSync(join(dir, f), "");
  git("add", ".");
  return dir;
};

test("only source files count toward the threshold", () => {
  assert.equal(
    sourceCount(["a.ts", "b.svelte", "c.md", "d.json", "e.py", ""]),
    3,
  );
});

test("a small repo, or the feature turned off, gets no codegraph", async () => {
  const dir = repo(["a.ts", "README.md"]);
  assert.deepEqual(await codegraphArgs(dir, () => {}, 2), []);
  assert.deepEqual(await codegraphArgs(dir, () => {}, 0), []);
});

test("an indexed worktree is reused, its index kept out of git", async () => {
  const dir = repo(["a.ts", "b.ts"]);
  mkdirSync(join(dir, ".codegraph"));
  writeFileSync(join(dir, ".codegraph", "codegraph.db"), "");
  const said = [];
  const args = await codegraphArgs(dir, (l) => said.push(l), 2);
  assert.equal(args[0], "--mcp-config");
  assert.deepEqual(JSON.parse(readFileSync(args[1], "utf8")), MCP);
  assert.deepEqual(said, [], "no re-index");
  const status = execFileSync("git", ["status", "--porcelain", "-uall"], {
    cwd: dir,
  });
  assert.equal(String(status).includes(".codegraph"), false);
  await codegraphArgs(dir, () => {}, 2);
  const exclude = readFileSync(join(dir, ".git", "info", "exclude"), "utf8");
  assert.equal(exclude.split(".codegraph/").length, 2, "excluded once");
});

test("the server runs per session, not as a daemon outliving the worktree", () => {
  assert.equal(MCP.mcpServers.codegraph.env.CODEGRAPH_NO_DAEMON, "1");
});
