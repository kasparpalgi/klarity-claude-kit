import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { isHosted, tokenFor } from "../src/gitea.js";
import { nextNumber, plan, withIssue } from "../src/hosted.js";

const D = "doc/todo";
const card = (over = {}) => ({
  id: "c1",
  slug: "addDarkMode",
  body: "# Add dark mode\n",
  task_file_path: null,
  ...over,
});

test("a hosted repo names its host", () => {
  assert.equal(isHosted("gitea.example.ts.net/codenew/horario"), true);
  assert.equal(isHosted("kasparpalgi/web-horario"), false);
});

test("the token is the host's, from config.json", () => {
  const path = join(mkdtempSync(join(tmpdir(), "hosted-")), "config.json");
  writeFileSync(path, JSON.stringify({ gitea: { "g.example.com": "t0k" } }));
  assert.equal(tokenFor("G.example.com/a/b", path), "t0k");
  assert.equal(tokenFor("h.example.com/a/b", path, []), null);
});

test("numbers a file by its issue unless a file holds that number", () => {
  assert.equal(nextNumber(["001-a-DONE.md"], 7), "007");
  assert.equal(nextNumber(["007-a-DONE.md", "009-b.md"], 7), "010");
  assert.equal(nextNumber([], null), "001");
});

test("adds the issue line issue.js reads, once", () => {
  assert.match(withIssue("# T\n", 7), /^_GitHub issue #7 — /m);
  assert.equal(
    withIssue("# T\n\n_GitHub issue #7 — x_\n", 7),
    "# T\n\n_GitHub issue #7 — x_\n",
  );
  assert.equal(withIssue("# T\n", null), "# T\n");
});

test("a new card gets a fresh file under its issue number", () => {
  const step = plan(card(), ["001-x-DONE.md"], D, 12);
  assert.equal(step.to, "doc/todo/012-addDarkMode-TODO.md");
  assert.match(step.body, /_GitHub issue #12/);
});

test("a queued file is left alone", () => {
  const c = card({ task_file_path: "doc/todo/012-addDarkMode-TODO.md" });
  assert.equal(plan(c, ["012-addDarkMode-TODO.md"], D, 12), null);
});

test("a draft is renamed to -TODO", () => {
  const c = card({ task_file_path: "doc/todo/012-addDarkMode.md" });
  assert.deepEqual(plan(c, ["012-addDarkMode.md"], D, 12), {
    from: "doc/todo/012-addDarkMode.md",
    to: "doc/todo/012-addDarkMode-TODO.md",
  });
});

test("a finished card still in the list is not queued again until it left it", () => {
  const c = card({ task_file_path: "doc/todo/012-addDarkMode-TODO.md" });
  assert.equal(plan(c, ["012-addDarkMode-DONE.md"], D, 12, false), null);
  assert.equal(plan(c, ["012-addDarkMode-BLOCKED.md"], D, 12, false), null);
  // Back from Review: a fresh file for the rework; a blocked one is picked up again.
  assert.equal(
    plan(c, ["012-addDarkMode-DONE.md"], D, 12, true).to,
    "doc/todo/013-addDarkMode-TODO.md",
  );
  assert.equal(
    plan(c, ["012-addDarkMode-BLOCKED.md"], D, 12, true).from,
    "doc/todo/012-addDarkMode-BLOCKED.md",
  );
});
