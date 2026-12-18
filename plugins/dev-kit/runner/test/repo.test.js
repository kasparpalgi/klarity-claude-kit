import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  unlinkSync,
  writeFileSync,
} from "node:fs";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  autoFinish,
  commitTaskDir,
  dirtyPaths,
  git as runnerGit,
  parkDirty,
  preflight,
} from "../src/repo.js";

/** A throwaway git repo with one committed file, so later edits read as dirty. */
function repo() {
  const path = mkdtempSync(join(tmpdir(), "repo-"));
  const git = (...a) => execFileSync("git", a, { cwd: path });
  git("init", "-q");
  git("config", "user.email", "t@t.t");
  git("config", "user.name", "t");
  writeFileSync(join(path, "a.txt"), "one\n");
  git("add", "-A");
  git("commit", "-qm", "init");
  return { path, git };
}

test("parkDirty stashes a run's leftover so the tree goes clean", async () => {
  const { path } = repo();
  writeFileSync(join(path, "a.txt"), "two\n"); // a modified tracked file
  writeFileSync(join(path, "new.ts"), "x"); // and an untracked one
  assert.equal((await dirtyPaths(path)).length, 2);

  const label = await parkDirty(path, "167-x-TODO.md");
  assert.match(label, /^runner: parked 167-x-TODO\.md at /);
  assert.deepEqual(await dirtyPaths(path), []); // preflight would now pass
});

test("untracked macOS ._ sidecars and .DS_Store are not dirt, but real files beside them are", async () => {
  const { path } = repo();
  mkdirSync(join(path, "sub"));
  writeFileSync(join(path, "._.env"), "x");
  writeFileSync(join(path, "sub", "._a.txt"), "x"); // a folder of only junk too
  writeFileSync(join(path, "sub", ".DS_Store"), "x");
  assert.deepEqual(await dirtyPaths(path), []);
  writeFileSync(join(path, "sub", "b.txt"), "x");
  assert.deepEqual(await dirtyPaths(path), ["sub/b.txt"]);
});

test("parkDirty is a no-op on a clean tree", async () => {
  const { path } = repo();
  assert.equal(await parkDirty(path, "167-x-TODO.md"), null);
});

test("parked work is recoverable with git stash pop", async () => {
  const { path, git } = repo();
  writeFileSync(join(path, "a.txt"), "two\n");
  await parkDirty(path, "167-x-TODO.md");
  git("stash", "pop");
  assert.deepEqual(await dirtyPaths(path), ["a.txt"]);
});

/** A repo with a committed task file under `doc/todo/`, the way a run leaves it. */
function repoWithTask(name, body) {
  const { path, git } = repo();
  mkdirSync(join(path, "doc/todo"), { recursive: true });
  writeFileSync(join(path, "doc/todo", name), body);
  git("add", "-A");
  git("commit", "-qm", "task");
  return { path, git };
}

test("autoFinish renames -TODO to -DONE, records a note, and leaves a clean tree", async () => {
  const { path } = repoWithTask("171-x-TODO.md", "# X\n\nOriginal.\n");
  const done = await autoFinish(path, "doc/todo", "171-x-TODO.md");

  assert.equal(done, "171-x-DONE.md");
  assert.ok(!existsSync(join(path, "doc/todo/171-x-TODO.md")));
  assert.ok(existsSync(join(path, "doc/todo/171-x-DONE.md")));
  assert.deepEqual(await dirtyPaths(path), []); // the rename is committed
  assert.match(
    readFileSync(join(path, "doc/todo/171-x-DONE.md"), "utf8"),
    /## Results/,
  );
});

test("autoFinish keeps the agent's own Results instead of appending its own", async () => {
  const body = "# X\n\n## Results\n\nAgent wrote this.\n";
  const { path } = repoWithTask("172-x-TODO.md", body);
  await autoFinish(path, "doc/todo", "172-x-TODO.md", { moved: true });

  const text = readFileSync(join(path, "doc/todo/172-x-DONE.md"), "utf8");
  assert.match(text, /Agent wrote this\./);
  assert.equal(text.match(/## Results/g).length, 1); // not doubled
});

test("commitTaskDir commits the deleted -TODO half of a half-committed rename", async () => {
  const { path, git } = repoWithTask("013-x-TODO.md", "# X\n");
  writeFileSync(
    join(path, "doc/todo/013-x-DONE.md"),
    "# X\n\n## Results\n\nDone.\n",
  );
  git("add", "doc/todo/013-x-DONE.md"); // the agent committed only the -DONE side
  git("commit", "-qm", "feat: x");
  git("rm", "-q", "--cached", "doc/todo/013-x-TODO.md");
  unlinkSync(join(path, "doc/todo/013-x-TODO.md"));
  assert.deepEqual(await dirtyPaths(path), ["doc/todo/013-x-TODO.md"]);

  assert.equal(
    await commitTaskDir(path, "doc/todo", "docs(todo): finish"),
    true,
  );
  assert.deepEqual(await dirtyPaths(path), []); // closeLoop can now run
});

/** A repo cloned from a bare origin, plus a second clone to move origin behind our back. */
function cloned() {
  const origin = mkdtempSync(join(tmpdir(), "origin-"));
  execFileSync("git", ["init", "-q", "--bare", "-b", "main", origin]);
  const { path } = repo(); // starts on whatever the local default branch is
  const git = (...a) => execFileSync("git", a, { cwd: path });
  git("branch", "-M", "main");
  git("remote", "add", "origin", origin);
  git("push", "-q", "-u", "origin", "main");

  const other = mkdtempSync(join(tmpdir(), "other-"));
  execFileSync("git", ["clone", "-q", origin, other]);
  const them = (...a) => execFileSync("git", a, { cwd: other });
  them("config", "user.email", "t@t.t");
  them("config", "user.name", "t");
  return { path, git, other, them };
}

test("preflight rebases past a divergence instead of wedging the repo", async () => {
  const { path, git, other, them } = cloned();
  writeFileSync(join(other, "theirs.txt"), "kanban\n"); // origin moves on
  them("add", "-A");
  them("commit", "-qm", "docs(todo): from Kanban");
  them("push", "-q");
  writeFileSync(join(path, "mine.txt"), "runner\n"); // and so do we
  git("add", "-A");
  git("commit", "-qm", "chore(todo): checkpoint");

  const { reason, notes } = await preflight(path, "doc/todo");
  assert.equal(reason, undefined);
  assert.ok(notes.some((n) => /rebased main onto origin\/main/.test(n)));
  assert.ok(notes.some((n) => /pushed 1 local commit/.test(n)));
  them("pull", "-q");
  assert.ok(existsSync(join(other, "mine.txt"))); // our commit reached origin
});

test("preflight still reports a divergence it cannot rebase, leaving a clean tree", async () => {
  const { path, git, other, them } = cloned();
  writeFileSync(join(other, "a.txt"), "theirs\n");
  them("commit", "-qam", "theirs");
  them("push", "-q");
  writeFileSync(join(path, "a.txt"), "mine\n"); // same file, same line
  git("commit", "-qam", "mine");

  const { kind, reason } = await preflight(path, "doc/todo");
  assert.equal(kind, "diverged");
  assert.match(reason, /will not rebase cleanly/);
  assert.deepEqual(await dirtyPaths(path), []); // the rebase was aborted
});

test("adoptOffScript turns an off-script ending into -BLOCKED, and leaves known ones", async () => {
  const { adoptOffScript } = await import("../src/repo.js");
  const { path, git } = repo();
  mkdirSync(join(path, "doc/todo"), { recursive: true });
  const file = (n) => writeFileSync(join(path, "doc/todo", n), "# t\n");
  file("076-price-PARTIAL.md");
  file("066-emails.md");
  file("070-pages-DONE.md");
  file("071-pagesNext.md"); // another task's draft
  git("add", "-A");
  git("commit", "-qm", "files");

  assert.equal(
    await adoptOffScript(path, "doc/todo", "076-price"),
    "076-price-BLOCKED.md",
  );
  assert.equal(
    await adoptOffScript(path, "doc/todo", "066-emails"),
    "066-emails-BLOCKED.md",
  );
  assert.equal(await adoptOffScript(path, "doc/todo", "070-pages"), null);
  assert.equal(await adoptOffScript(path, "doc/todo", "071-pages"), null);
  assert.ok(existsSync(join(path, "doc/todo/076-price-BLOCKED.md")));
  assert.ok(existsSync(join(path, "doc/todo/071-pagesNext.md")));
  assert.deepEqual(await dirtyPaths(path), []);
});

test("a fetch on a connection that went silent fails instead of hanging (#56)", async (t) => {
  assert.equal(process.env.GIT_HTTP_LOW_SPEED_TIME, "60");
  process.env.GIT_HTTP_LOW_SPEED_TIME = "1";
  t.after(() => (process.env.GIT_HTTP_LOW_SPEED_TIME = "60"));
  const sockets = [];
  const server = createServer((s) => sockets.push(s)); // accepts, never answers
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  t.after(() => {
    sockets.forEach((s) => s.destroy());
    server.close();
  });
  const { path, git } = repo();
  git("remote", "add", "origin", `http://127.0.0.1:${server.address().port}/x`);
  await assert.rejects(runnerGit(["fetch", "origin"], path), /too slow/i);
});
