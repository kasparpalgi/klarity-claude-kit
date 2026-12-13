import { test } from "node:test";
import assert from "node:assert/strict";
import { unfinished, unqueuePlan } from "../src/hostedFiles.js";

const D = "doc/todo";
const ID = "94e8299f-6281-4fc7-adf5-5d7798373690";
const OTHER = "11111111-6281-4fc7-adf5-5d7798373690";
const from = (id) =>
  `# T\n\n_From Kanban card \`${id}\`, moved to the agent list._\n`;

test("a card that left the agent list takes its -TODO back to draft", () => {
  const c = { task_file_path: `${D}/012-dark-TODO.md` };
  assert.deepEqual(unqueuePlan(c, ["012-dark-TODO.md"], D), {
    from: `${D}/012-dark-TODO.md`,
    to: `${D}/012-dark.md`,
  });
});

test("nothing to unqueue: a draft, a finished file, a file already gone", () => {
  const at = (p) => ({ task_file_path: `${D}/${p}` });
  assert.equal(unqueuePlan(at("012-dark.md"), ["012-dark.md"], D), null);
  assert.equal(
    unqueuePlan(at("012-dark-DONE.md"), ["012-dark-DONE.md"], D),
    null,
  );
  assert.equal(unqueuePlan(at("012-dark-TODO.md"), [], D), null);
  assert.equal(unqueuePlan({ task_file_path: null }, [], D), null);
});

test("unfinished files by card; finished stems and hand-written files stay out", () => {
  const texts = {
    "012-dark-TODO.md": from(ID),
    "013-done-DONE.md": from(OTHER),
    "013-done.md": from(OTHER),
    "014-byHand-TODO.md": "# By hand\n",
    "015-quoted.md": "# F\n\n(from Kanban card `" + OTHER + "`)\n",
  };
  const names = [...Object.keys(texts), "012-dark.log"];
  const got = unfinished(names, (n) => texts[n]);
  assert.deepEqual([...got.keys()], ["012-dark"]);
  assert.deepEqual(got.get("012-dark").files, [
    "012-dark-TODO.md",
    "012-dark.log",
  ]);
  assert.equal(got.get("012-dark").card, ID);
});

test("unqueue and delete commit, push and tell the Kanban", async () => {
  const { execFileSync } = await import("node:child_process");
  const { mkdirSync, mkdtempSync, readdirSync, writeFileSync } =
    await import("node:fs");
  const { tmpdir } = await import("node:os");
  const { join } = await import("node:path");
  const { KANBAN, fakeApi } = await import("./fakeApi.js");
  const { dropDeleted, unqueue } = await import("../src/hostedFiles.js");
  const tmp = mkdtempSync(join(tmpdir(), "hostedFiles-"));
  const git = (args, cwd) => execFileSync("git", args, { cwd, stdio: "pipe" });
  git(["init", "-q", "--bare", "-b", "main", "o.git"], tmp);
  git(["clone", "-q", "o.git", "w"], tmp);
  const repo = join(tmp, "w");
  git(["config", "user.email", "t@t"], repo);
  git(["config", "user.name", "t"], repo);
  mkdirSync(join(repo, D), { recursive: true });
  writeFileSync(join(repo, D, "012-dark-TODO.md"), from(ID));
  writeFileSync(
    join(repo, D, "013-gone-TODO.md"),
    `${from(OTHER)}\n_GitHub issue #13 — x_\n`,
  );
  git(["add", "."], repo);
  git(["commit", "-qm", "init"], repo);
  git(["push", "-q", "origin", "main"], repo);
  const seen = fakeApi({
    updateCard: () => ({ updated: true }),
    releaseCard: () => ({ released: true }),
    cards: () => [],
  });
  const names = () => readdirSync(join(repo, D));
  const card = {
    id: ID,
    task_file_path: `${D}/012-dark-TODO.md`,
    agent_machine: "mac",
    github_issue_number: 12,
  };
  const line = await unqueue(
    KANBAN,
    { repoPath: repo, dir: D, names: names() },
    card,
  );
  assert.equal(
    line,
    `${D}/012-dark.md back to draft — the card left the agent list`,
  );
  const closed = [];
  const issueApi = async (path, opts) => closed.push([path, opts.body]);
  const lines = await dropDeleted(KANBAN, issueApi, {
    repoPath: repo,
    dir: D,
    names: names(),
    onBoard: new Set([ID]),
  });
  assert.deepEqual(lines, [
    "deleted 013-gone-TODO.md with its card",
    "issue #13 closed with its card",
  ]);
  assert.deepEqual(closed, [["/issues/13", { state: "closed" }]]);
  assert.deepEqual(names(), ["012-dark.md"]);
  const log = git(["log", "--format=%s", "origin/main"], repo).toString();
  assert.match(log, /delete 013-gone-TODO.md with its card \(#13\)/);
  assert.match(log, /012-dark.md back to draft \(#12\)/);
  assert.deepEqual(
    seen.map(([op]) => op),
    ["updateCard", "releaseCard", "cards"],
  );
});

test("a refused push is undone and says why", async () => {
  const { execFileSync } = await import("node:child_process");
  const { chmodSync, mkdtempSync, writeFileSync } = await import("node:fs");
  const { tmpdir } = await import("node:os");
  const { join } = await import("node:path");
  const { commitPush } = await import("../src/hostedFiles.js");
  const tmp = mkdtempSync(join(tmpdir(), "hostedRefuse-"));
  const git = (args, cwd) => execFileSync("git", args, { cwd, stdio: "pipe" });
  git(["init", "-q", "--bare", "-b", "main", "o.git"], tmp);
  git(["clone", "-q", "o.git", "w"], tmp);
  const repo = join(tmp, "w");
  git(["config", "user.email", "t@t"], repo);
  git(["config", "user.name", "t"], repo);
  git(["commit", "-q", "--allow-empty", "-m", "init"], repo);
  git(["push", "-q", "origin", "main"], repo);
  const hook = join(tmp, "o.git", "hooks", "pre-receive");
  writeFileSync(
    hook,
    "#!/bin/sh\necho 'Not allowed to push to protected branch main' >&2\nexit 1\n",
  );
  chmodSync(hook, 0o755);
  writeFileSync(join(repo, "a.md"), "a\n");
  git(["add", "a.md"], repo);
  const why = await commitPush(repo, "docs(todo): a");
  assert.match(why, /protected branch main/);
  assert.equal(
    git(["rev-list", "--count", "HEAD"], repo).toString().trim(),
    "1",
  );
});
