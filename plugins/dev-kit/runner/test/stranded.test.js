import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fakeApi, KANBAN } from "./fakeApi.js";
import { draftPaths, healStranded } from "../src/stranded.js";

const kanban = { ...KANBAN, lists: { todo: "TODO" } };

function repo(...names) {
  const repoPath = mkdtempSync(join(tmpdir(), "stranded-"));
  mkdirSync(join(repoPath, "doc/todo"), { recursive: true });
  for (const n of names) writeFileSync(join(repoPath, "doc/todo", n), "x");
  return repoPath;
}

test("asks about drafts only, as themselves and as the -TODO they would become", () => {
  const repoPath = repo(
    "060-marketing.md",
    "061-queued.md",
    "061-queued-TODO.md",
    "062-done-DONE.md",
    "063-run.log",
  );
  assert.deepEqual(draftPaths(join(repoPath, "doc/todo"), "doc/todo"), [
    "doc/todo/060-marketing.md",
    "doc/todo/060-marketing-TODO.md",
  ]);
});

const LONDON = {
  id: "a",
  task_file_path: "doc/todo/070-london-TODO.md",
  list: { name: "TODO" },
};
const LATER = {
  id: "b",
  task_file_path: "doc/todo/080-later.md",
  list: { name: "Backlog" },
};

/** The runner's own deps, with `queue` faked and what it did on record. */
function deps(queue, over = {}) {
  const pings = [];
  const queued = [];
  const kept = new Set();
  return {
    pings,
    queued,
    kept,
    notify: async (title, body) => pings.push(body),
    once: (k) => !kept.has(k) && !!kept.add(k),
    noted: (k) => kept.has(k),
    queue: async (_, __, id) => (queued.push(id), queue(id)),
    ...over,
  };
}

test("queues a card left in the agent list on its second sighting, with no ping", async () => {
  fakeApi({ cards: () => [LONDON, LATER] });
  const at = {
    repoName: "o/heal",
    repoPath: repo("070-london.md", "080-later.md"),
    dir: "doc/todo",
  };
  const d = deps(() => "doc/todo/070-london-TODO.md");
  assert.deepEqual(await healStranded(kanban, at, d), []); // maybe mid-write
  assert.deepEqual(d.queued, []);
  const lines = await healStranded(kanban, at, d);
  assert.match(lines[0], /070-london-TODO\.md queued/);
  assert.deepEqual(d.queued, ["a"]);
  assert.deepEqual([d.pings.length, d.kept.size], [0, 0]); // lost again later: healed again
});

test("a card it cannot queue pings once and is a person's from then on", async () => {
  fakeApi({ cards: () => [LONDON] });
  const at = {
    repoName: "o/fails",
    repoPath: repo("070-london.md"),
    dir: "doc/todo",
  };
  const d = deps(() => {
    throw new Error("push refused (protected branch)");
  });
  await healStranded(kanban, at, d);
  await healStranded(kanban, at, d);
  assert.match(
    d.pings[0],
    /070-london-TODO\.md[\s\S]*protected branch[\s\S]*Move it out and back/,
  );
  for (let i = 0; i < 3; i++)
    assert.deepEqual(await healStranded(kanban, at, d), []);
  assert.deepEqual([d.pings.length, d.queued.length], [1, 1]);
});

test("a sighting is looked at again after two minutes, not a whole everyMs", async () => {
  const seen = fakeApi({ cards: () => [LONDON] });
  const at = {
    repoName: "o/soon",
    repoPath: repo("070-london.md"),
    dir: "doc/todo",
  };
  const d = deps(() => null, { everyMs: 15 * 60000 });
  await healStranded(kanban, at, { ...d, now: 1000 });
  await healStranded(kanban, at, { ...d, now: 60000 }); // too soon
  assert.equal(seen.length, 1);
  await healStranded(kanban, at, { ...d, now: 122000 });
  assert.deepEqual(d.queued, ["a"]);
});

test("asks nothing when the folder has no drafts", async () => {
  const seen = fakeApi({ cards: () => [] });
  const at = {
    repoName: "o/r",
    repoPath: repo("1-a-TODO.md"),
    dir: "doc/todo",
  };
  assert.deepEqual(await healStranded(kanban, at, deps()), []);
  assert.equal(seen.length, 0);
});

test("asks the board at most once per everyMs for each repo", async () => {
  const seen = fakeApi({ cards: () => [] });
  const at = {
    repoName: "o/throttled",
    repoPath: repo("1-a.md"),
    dir: "doc/todo",
  };
  const d = deps(() => null, { everyMs: 60000 });
  await healStranded(kanban, at, { ...d, now: 1000 });
  await healStranded(kanban, at, { ...d, now: 30000 }); // inside the minute: no call
  await healStranded(
    kanban,
    { ...at, repoName: "o/other" },
    { ...d, now: 30000 },
  );
  await healStranded(kanban, at, { ...d, now: 61000 });
  assert.equal(seen.length, 3);
});
