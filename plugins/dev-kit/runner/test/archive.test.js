import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { archiveOld, toArchive, withArchive } from "../src/archive.js";
import { reviewed } from "../src/pr.js";

const D = "doc/todo";
const pad = (n) => String(n).padStart(3, "0");
const done = (n) =>
  Array.from({ length: n }, (_, i) => `${pad(i + 1)}-t-DONE.md`);

test("nothing moves up to 25 finished files, the 26th leaves the newest 20", () => {
  assert.deepEqual(toArchive(done(25), new Map()), []);
  assert.deepEqual(toArchive(done(26), new Map()).sort(), done(6));
});

test("open work neither counts nor moves", () => {
  const open = ["001-a-BLOCKED.md", "002-b.md", "003-c-TODO.md", "notes.md"];
  assert.deepEqual(toArchive([...open, ...done(25)], new Map()), []);
  // Its -DONE is what keeps a leftover -TODO of the same stem from running.
  const moved = toArchive(["001-t-TODO.md", ...done(27)], new Map());
  assert.equal(moved.includes("001-t-DONE.md"), false);
  assert.equal(moved.length, 6);
});

test("a split task's 063.1 is a finished task too", () => {
  const split = ["000.1-a-DONE.md", "000.2-b-DONE.md"];
  assert.deepEqual(toArchive([...split, ...done(24)], new Map()).sort(), [
    ...split,
    ...done(4),
  ]);
});

test("a low number that finished last stays", () => {
  const at = new Map(done(26).map((n) => [n, 100]));
  at.set("001-t-DONE.md", 200);
  assert.deepEqual(toArchive(done(26), at).sort(), done(7).slice(1));
});

/** A bare origin with 26 finished tasks, #1 finished last, and two runner clones. */
function setup() {
  const root = mkdtempSync(join(tmpdir(), "archive-"));
  const run = (cwd, ...a) => execFileSync("git", a, { cwd, encoding: "utf8" });
  run(root, "init", "-q", "--bare", "origin.git");
  const clone = (name) => {
    const path = join(root, name);
    run(root, "clone", "-q", "origin.git", name);
    run(path, "config", "user.email", "t@t.t");
    run(path, "config", "user.name", name);
    return path;
  };
  const seed = clone("seed");
  mkdirSync(join(seed, D), { recursive: true });
  const commit = (at) => {
    run(seed, "add", "-A");
    const env = { ...process.env, GIT_COMMITTER_DATE: `${at} +0000` };
    execFileSync("git", ["commit", "-qm", "x"], { cwd: seed, env });
  };
  writeFileSync(join(seed, D, ".gitignore"), "*.log\n");
  for (const n of done(26))
    writeFileSync(join(seed, D, n.replace("001-t-DONE", "001-t-TODO")), n);
  writeFileSync(join(seed, D, "030-x-BLOCKED.md"), "b");
  commit(1700000000);
  run(seed, "mv", `${D}/001-t-TODO.md`, `${D}/001-t-DONE.md`);
  commit(1700000100);
  run(seed, "push", "-q", "origin", "HEAD");
  return { run, dell: clone("dell"), karel: clone("karel") };
}

test("two runners archive the same files once; each moves its own logs", async () => {
  const { run, dell, karel } = setup();
  for (const c of [dell, karel])
    for (const n of ["002-t.log", "026-t.log"])
      writeFileSync(join(c, D, n), "log");
  const said = [await archiveOld(dell, D), await archiveOld(karel, D)];
  for (const s of said) assert.match(s.join(), /^6 finished task file\(s\) → /);

  for (const c of [dell, karel]) {
    const names = readdirSync(join(c, D));
    assert.equal(names.filter((n) => /-DONE\.md$/.test(n)).length, 20);
    assert.ok(names.includes("001-t-DONE.md"));
    assert.ok(names.includes("030-x-BLOCKED.md"));
    assert.deepEqual(readdirSync(join(c, D, "archive")).sort(), [
      "002-t-DONE.md",
      "002-t.log",
      ...done(7).slice(2),
    ]);
    assert.ok(existsSync(join(c, D, "026-t.log")));
    assert.equal(run(c, "status", "--porcelain"), "");
  }
  const log = run(dell, "ls-remote", "origin", "HEAD").split("\t")[0];
  assert.equal(run(karel, "rev-parse", "HEAD").trim(), log);
  assert.deepEqual(await archiveOld(dell, D), []);
});

test("an archived review still counts, so its PR gets no second one", () => {
  const full = mkdtempSync(join(tmpdir(), "archived-"));
  mkdirSync(join(full, "archive"));
  writeFileSync(join(full, "archive/009-codeReviewPr7-DONE.md"), "PR #7");
  assert.equal(reviewed(full, withArchive(full), 7), true);
  assert.equal(reviewed(full, withArchive(full), 8), false);
});
