import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fakeApi, KANBAN } from "./fakeApi.js";
import { queueDraft, queuedText } from "../src/requeue.js";

const ID = "ab33b90b-b9ac-4cf1-a363-48bb18a98dcc";
const D = "doc/todo";
const DRAFT =
  "> Run with: Sonnet 5.6 / high\n\n# Own undo\n\nTake back only yours.\n";
const BODY = `> Machine: karel

# Own undo

## Original Requirement

[NEVER REMOVE]

Take back only yours.

_From Kanban card \`${ID}\`, moved to the agent list._

_GitHub issue #36 — end the commit subject with \`(#36)\`._
`;
const card = (over = {}) => ({
  id: ID,
  list_id: "todo",
  text: "Take back only yours.",
  body: BODY,
  task_file_path: `${D}/036-ownUndo.md`,
  github_issue_number: 36,
  ...over,
});

const git = (cwd, ...args) =>
  execFileSync("git", args, { cwd, encoding: "utf8", stdio: "pipe" }).trim();

/** An origin holding the draft, and `n` clones of it. */
function clones(n) {
  const root = mkdtempSync(join(tmpdir(), "requeue-"));
  const clone = (name) => {
    git(root, "clone", "-q", "origin.git", name);
    const cwd = join(root, name);
    git(cwd, "config", "user.name", name);
    git(cwd, "config", "user.email", `${name}@test`);
    return cwd;
  };
  git(root, "init", "-q", "--bare", "-b", "main", "origin.git");
  const seed = clone("seed");
  mkdirSync(join(seed, D), { recursive: true });
  writeFileSync(join(seed, D, "036-ownUndo.md"), DRAFT);
  git(seed, "add", "-A");
  git(seed, "commit", "-qm", "draft");
  git(seed, "push", "-q", "origin", "HEAD:main");
  return Array.from({ length: n }, (_, i) => clone(`c${i}`));
}

/** The board's side, remembering the card's path and its comments. */
function board(over) {
  const c = card(over);
  const comments = [];
  fakeApi({
    hostedCards: () => ({ agentList: "todo", userId: "u", cards: [c] }),
    updateCard: ({ set }) => Object.assign(c, set),
    comments: ({ content }) => comments.filter((x) => x === content),
    createComment: ({ content }) => comments.push(content),
  });
  return { c, comments };
}

const at = (repoPath) => ({ repoName: "o/robi", repoPath, dir: D });
const tree = (cwd) => {
  git(cwd, "fetch", "-q");
  return git(cwd, "ls-tree", "-r", "--name-only", "origin/main");
};

test("the draft's words, under the card's machine and with its footer", () => {
  const text = queuedText(DRAFT, card());
  assert.match(
    text,
    /^> Run with: Sonnet 5\.6 \/ high\n> Machine: karel\n\n# Own undo\n/,
  );
  assert.match(text, new RegExp(`^_From Kanban card \`${ID}\``, "m"));
  assert.equal(text.match(/^_GitHub issue #36/gm).length, 1);
  assert.equal(queuedText(text, card()), text); // nothing added twice
});

test("an old machine line goes when the card is on Auto, and comments come along", () => {
  const body = `${BODY.replace("> Machine: karel\n\n", "")}\n## Card comments\n\nStill broken.\n`;
  const text = queuedText(`> Machine: dell\n\n${DRAFT}`, card({ body }));
  assert.doesNotMatch(text, /^> Machine:/m);
  assert.match(text, /## Card comments\n\nStill broken\.\n$/);
});

test("the card's size replaces the draft's, and one session drops it", () => {
  const body = BODY.replace("karel\n", "karel\n> Sessions: multi\n");
  const text = queuedText(DRAFT, card({ body }));
  assert.match(
    text,
    /^> Run with: .*\n> Machine: karel\n> Sessions: multi\n\n# Own undo\n/,
  );
  assert.equal(queuedText(text, card({ body })), text);
  assert.doesNotMatch(queuedText(text, card()), /^> Sessions:/m);
});

test("a card edited since its draft goes with the card's text", () => {
  assert.equal(queuedText(DRAFT, card({ text: "Something new" })), BODY);
});

test("writes the -TODO file to origin and tells the card", async () => {
  const [a] = clones(1);
  const { c, comments } = board();
  const todo = `${D}/036-ownUndo-TODO.md`;
  assert.equal(await queueDraft(KANBAN, at(a), ID), todo);
  assert.equal(tree(a), todo);
  assert.match(readFileSync(join(a, todo), "utf8"), /^> Machine: karel$/m);
  assert.equal(c.task_file_path, todo);
  assert.deepEqual(comments, [`Task file ready: ${todo} (#36)`]);
  assert.equal(git(a, "status", "--porcelain"), "");
});

test("two runners at once: one file, one comment, both clones clean", async () => {
  const [a, b] = clones(2);
  const { comments } = board();
  await Promise.all([a, b].map((r) => queueDraft(KANBAN, at(r), ID)));
  assert.equal(tree(a), `${D}/036-ownUndo-TODO.md`);
  assert.equal(new Set(comments).size, 1);
  for (const r of [a, b]) {
    git(r, "pull", "-q", "--ff-only");
    assert.equal(git(r, "status", "--porcelain"), "");
    assert.equal(
      git(r, "rev-parse", "HEAD"),
      git(r, "rev-parse", "origin/main"),
    );
  }
});

test("a card that left the agent list is not queued", async () => {
  const [a] = clones(1);
  board({ list_id: "backlog" });
  await assert.rejects(
    queueDraft(KANBAN, at(a), ID),
    /not in the board's agent list/,
  );
  assert.equal(tree(a), `${D}/036-ownUndo.md`);
});

test("a refused push leaves the clone as it was", async () => {
  const [a] = clones(1);
  board();
  git(a, "remote", "set-url", "--push", "origin", "/nowhere");
  await assert.rejects(queueDraft(KANBAN, at(a), ID), /push refused/);
  assert.equal(git(a, "status", "--porcelain"), "");
  assert.equal(git(a, "rev-parse", "HEAD"), git(a, "rev-parse", "origin/main"));
});
