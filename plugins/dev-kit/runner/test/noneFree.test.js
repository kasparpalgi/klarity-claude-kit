import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { KANBAN, fakeApi } from "./fakeApi.js";
import { noneFreeLine, sayNoneFree } from "../src/noneFree.js";
import { STATUS } from "../src/status.js";

const CARD = "aaaaaaaa-1111-2222-3333-444455556666";
const MIN = 60_000;
let seq = 0;

/** A card with `comments` (oldest first) and `say(machine, note)`, the task `age` old. */
function setup(comments = [], age = 20 * MIN) {
  const dir = mkdtempSync(join(tmpdir(), "nonefree-"));
  const stem = `0${++seq}-x`;
  const path = join(dir, `${stem}-TODO.md`);
  writeFileSync(path, `_From Kanban card \`${CARD}\`, moved._\n`);
  const calls = fakeApi({
    board: () => ({ id: "b", user_id: "u", lists: [] }),
    comments: () => [...comments].reverse(),
    createComment: ({ content }) => {
      comments.push({ id: `c${comments.length}`, content });
      return { id: comments.at(-1).id };
    },
    updateComment: ({ id, content }) => {
      comments.find((c) => c.id === id).content = content;
      return { id };
    },
  });
  // Not a git repo, so the file's own mtime is when it was queued.
  const tasks = [
    { stem, name: `${stem}-TODO.md`, path, mtime: Date.now() - age },
  ];
  const say = (machine, note) =>
    sayNoneFree(KANBAN, {
      repoName: "o/r",
      repoPath: dir,
      dir: "",
      tasks,
      machine,
      note,
    });
  return { comments, calls, say };
}

test("every stopped runner adds its reason to one line, and replaces only its own", async () => {
  const { comments, say } = setup();
  await say("dell", "usage limit, back 19:21");
  await say("mac", "Claude login expired on mac");
  await say("dell", "usage limit, back 23:21");
  assert.equal(comments.length, 1);
  assert.match(comments[0].content, STATUS);
  assert.match(
    comments[0].content,
    /^⏳ Waiting on a free runner since \d\d:\d\d · mac: Claude login expired on mac · dell: usage limit, back 23:21$/,
  );
});

test("the same reason asks the board once, not on every tick", async () => {
  const { calls, say } = setup();
  await say("dell", "usage limit, back 19:21");
  const asked = calls.length;
  await say("dell", "usage limit, back 19:21");
  assert.equal(calls.length, asked);
});

test("a fresh card says nothing yet: a free runner may still come", async () => {
  const { calls, say } = setup([], 2 * MIN);
  await say("dell", "usage limit");
  assert.equal(calls.length, 0);
});

test("a card that runs, asks or failed somewhere keeps its line", async () => {
  for (const line of [
    "▶ Running on karel since 14:02",
    "⏸ Needs you on karel since 14:02",
    "✘ Failed on karel 14:02–14:05 · exit 1",
  ]) {
    const { comments, say } = setup([{ id: "a", content: line }]);
    await say("dell", "usage limit");
    assert.deepEqual(comments, [{ id: "a", content: line }]);
  }
});

test("takes over a walled run's line, and leaves a finished one standing", async () => {
  const walled = "⏳ Waiting on dell since 16:17 · attempt 1 · usage limit";
  const a = setup([{ id: "a", content: walled }]);
  await a.say("dell", "usage limit, back 19:21");
  assert.equal(a.comments.length, 1);
  assert.match(a.comments[0].content, /^⏳ Waiting on a free runner since/);

  const b = setup([{ id: "a", content: "■ Finished on dell 09:00–09:30" }]);
  await b.say("dell", "usage limit, back 19:21");
  assert.equal(b.comments.length, 2);
});

test("noneFreeLine starts its own line over anything else", () => {
  assert.match(
    noneFreeLine("⏳ Waiting on dell since 16:17 · x", "mac", "why"),
    /^⏳ Waiting on a free runner since \d\d:\d\d · mac: why$/,
  );
});
