import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fakeApi, KANBAN } from "./fakeApi.js";
import { draftPaths, warnStranded } from "../src/stranded.js";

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

test("pings once for a card left in the agent list, from its second sighting on", async () => {
  const repoPath = repo("070-london.md", "080-later.md");
  fakeApi({
    cards: () => [
      {
        id: "a",
        task_file_path: "doc/todo/070-london-TODO.md",
        list: { name: "TODO" },
      },
      {
        id: "b",
        task_file_path: "doc/todo/080-later.md",
        list: { name: "Backlog" },
      },
    ],
  });
  const pings = [];
  const noted = new Set();
  const deps = {
    notify: async (title, body) => pings.push(body),
    once: (k) => !noted.has(k) && !!noted.add(k),
  };
  const at = { repoName: "o/r", repoPath, dir: "doc/todo" };

  assert.deepEqual(await warnStranded(kanban, at, deps), []); // maybe mid-write
  const lines = await warnStranded(kanban, at, deps);
  assert.equal(lines.length, 1);
  assert.match(pings[0], /070-london-TODO\.md[\s\S]*Move it out and back/);
  assert.deepEqual(await warnStranded(kanban, at, deps), []); // once
  assert.equal(pings.length, 1);
});

test("asks nothing when the folder has no drafts", async () => {
  const seen = fakeApi({ cards: () => [] });
  const at = {
    repoName: "o/r",
    repoPath: repo("1-a-TODO.md"),
    dir: "doc/todo",
  };
  const deps = { notify: async () => {}, once: () => true };
  assert.deepEqual(await warnStranded(kanban, at, deps), []);
  assert.equal(seen.length, 0);
});

test("asks the board at most once per everyMs for each repo", async () => {
  const seen = fakeApi({ cards: () => [] });
  const at = {
    repoName: "o/throttled",
    repoPath: repo("1-a.md"),
    dir: "doc/todo",
  };
  const deps = { notify: async () => {}, once: () => true, everyMs: 60000 };
  await warnStranded(kanban, at, { ...deps, now: 1000 });
  await warnStranded(kanban, at, { ...deps, now: 30000 }); // inside the minute: no call
  await warnStranded(
    kanban,
    { ...at, repoName: "o/other" },
    { ...deps, now: 30000 },
  );
  await warnStranded(kanban, at, { ...deps, now: 61000 });
  assert.equal(seen.length, 3);
});
