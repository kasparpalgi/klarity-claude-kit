import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { KANBAN, fakeApi } from "./fakeApi.js";
import { claim, withMachine } from "../src/claim.js";

const CARD = "aaaaaaaa-1111-2222-3333-444455556666";

/** A clone with one Auto task file, and the commit it sits at. */
function repo(body) {
  const path = mkdtempSync(join(tmpdir(), "claim-"));
  const git = (...a) => execFileSync("git", a, { cwd: path, encoding: "utf8" });
  git("init", "-q");
  mkdirSync(join(path, "doc/todo"), { recursive: true });
  const name = "007-cookie-TODO.md";
  writeFileSync(join(path, "doc/todo", name), body);
  git("add", "-A");
  git("-c", "user.email=t@t.t", "-c", "user.name=t", "commit", "-qm", "task");
  const task = { name, path: join(path, "doc/todo", name) };
  return { path, task, head: () => git("rev-parse", "HEAD").trim() };
}

/**
 * An in-memory Hasura: one board, cards with an `agent_machine` swapped atomically.
 * `late` cards only show up from the `n`th look at a path on.
 */
function fakeKanban(cards = [], late = { n: Infinity, cards: [] }) {
  let looks = 0;
  let seq = 0;
  const kanban = { ...KANBAN, lists: { todo: "TODO" }, cards };
  fakeApi({
    claimCard: ({ id, machine }) => {
      const c = cards.find((c) => c.id === id);
      const free = c && (!c.agent_machine || c.agent_machine === machine);
      if (free) c.agent_machine = machine;
      return { claimed: !!free };
    },
    board: () => ({
      id: "b",
      user_id: "u",
      lists: [{ id: "l-todo", name: "TODO" }],
    }),
    createCard: (o) => {
      const card = { ...o, id: `c${++seq}` };
      cards.push(card);
      return { id: card.id };
    },
    deleteCard: ({ id }) => {
      cards.splice(
        cards.findIndex((c) => c.id === id),
        1,
      );
      return { deleted: true };
    },
    cards: ({ ids, paths }) => {
      if (ids) return cards.filter((c) => ids.includes(c.id)).map(({ id }) => ({ id }));
      if (++looks === late.n) cards.unshift(...late.cards);
      return cards
        .filter((c) => paths.includes(c.task_file_path))
        .map(({ id }) => ({ id }));
    },
  });
  return kanban;
}

test("of two runners claiming the same card, exactly one wins — and git never moves", async () => {
  const { path, task, head } = repo(
    `# Cookie\n\n_From Kanban card \`${CARD}\`._\n`,
  );
  const kanban = fakeKanban([{ id: CARD, agent_machine: null }]);
  const before = head();
  const args = (me) => ({ repoName: "o/r", dir: "doc/todo", task, me });

  const won = await Promise.all([
    claim(kanban, args("dell")),
    claim(kanban, args("karel")),
  ]);

  assert.deepEqual(won.toSorted(), [false, true]);
  assert.equal(kanban.cards[0].agent_machine, won[0] ? "dell" : "karel");
  assert.equal(head(), before, "no claim commit");
  assert.equal(
    execFileSync("git", ["status", "--porcelain"], {
      cwd: path,
      encoding: "utf8",
    }),
    "",
  );
  // The winner claims again after a restart; the loser still loses.
  const winner = won[0] ? "dell" : "karel";
  assert.equal(await claim(kanban, args(winner)), true);
  assert.equal(
    await claim(kanban, args(winner === "dell" ? "karel" : "dell")),
    false,
  );
});

test("a card-less task is adopted as one TODO card, however many runners race for it", async () => {
  const { task } = repo("# Gate failure\n");
  const kanban = fakeKanban();
  const args = (me) => ({ repoName: "o/r", dir: "doc/todo", task, me });

  const won = await Promise.all([
    claim(kanban, args("dell")),
    claim(kanban, args("karel")),
  ]);

  assert.deepEqual(won.toSorted(), [false, true]);
  assert.equal(kanban.cards.length, 1);
  assert.equal(kanban.cards[0].task_file_path, "doc/todo/007-cookie-TODO.md");
  assert.equal(kanban.cards[0].list_id, "l-todo");
  assert.equal(kanban.cards[0].title, "Gate failure");
});

test("a card deleted since its file was written is not another runner's claim", async () => {
  const { task } = repo(`# Cookie\n\n_From Kanban card \`${CARD}\`._\n`);
  const kanban = fakeKanban();
  const won = await claim(kanban, {
    repoName: "o/r",
    dir: "doc/todo",
    task,
    me: "dell",
  });
  assert.equal(won, true);
  assert.equal(kanban.cards.length, 1, "adopted as a new card");
  assert.equal(kanban.cards[0].agent_machine, "dell");
});

test("an older card that shows up after ours was claimed wins, and ours is dropped", async () => {
  const { task } = repo("# Gate failure\n");
  const kanban = fakeKanban([], {
    n: 3,
    cards: [
      {
        id: "older",
        task_file_path: "doc/todo/007-cookie-TODO.md",
        agent_machine: "karel",
      },
    ],
  });
  const won = await claim(kanban, {
    repoName: "o/r",
    dir: "doc/todo",
    task,
    me: "dell",
  });
  assert.equal(won, false);
  assert.deepEqual(
    kanban.cards.map((c) => c.id),
    ["older"],
  );
});

test("withMachine puts the line under the tier line", () => {
  assert.equal(
    withMachine("> Run with: Opus 5 / high\n\n# T\n", "dell"),
    "> Run with: Opus 5 / high\n> Machine: dell\n\n# T\n",
  );
  assert.equal(withMachine("\n# T\n", "dell"), "> Machine: dell\n\n# T\n");
});

/** A bare origin holding one Auto task, and `clone(who)` to check it out. */
function origin(body) {
  const root = mkdtempSync(join(tmpdir(), "claim-"));
  const run = (cwd, ...a) => execFileSync("git", a, { cwd, encoding: "utf8" });
  run(root, "init", "-q", "--bare", "-b", "main", "origin.git");
  const name = "007-cookie-TODO.md";
  const clone = (who) => {
    run(root, "clone", "-q", "origin.git", who);
    const path = join(root, who);
    run(path, "config", "user.email", "t@t.t");
    run(path, "config", "user.name", who);
    return path;
  };
  const seed = clone("seed");
  mkdirSync(join(seed, "doc/todo"), { recursive: true });
  writeFileSync(join(seed, "doc/todo", name), body);
  run(seed, "add", "-A");
  run(seed, "commit", "-qm", "task");
  run(seed, "push", "-q", "origin", "HEAD:main");
  const args = (path, me) => ({
    repoPath: path,
    repoName: "o/r",
    dir: "doc/todo",
    task: { name, number: "007", path: join(path, "doc/todo", name) },
    me,
  });
  return { run, name, seed, clone, args };
}

test("with no Kanban the pushed `> Machine:` line is the lock, as before", async () => {
  const { run, name, clone, args } = origin(
    "> Run with: Opus 5 / high\n\n# Cookie\n",
  );
  const [dell, karel] = [clone("dell"), clone("karel")];

  assert.equal(await claim({}, args(dell, "dell")), true);
  assert.equal(await claim({}, args(karel, "karel")), false);
  assert.equal(run(karel, "status", "--porcelain"), "");
  run(karel, "pull", "-q", "--ff-only");
  assert.match(
    readFileSync(join(karel, "doc/todo", name), "utf8"),
    /^> Machine: dell$/m,
  );
});

test("a runner with a token stands down when origin's copy names another runner (#24)", async () => {
  const { run, name, seed, clone, args } = origin(
    `> Run with: Opus 5 / high\n\n# Cookie\n\n_From Kanban card \`${CARD}\`._\n`,
  );
  const dell = clone("dell");
  const kanban = fakeKanban([{ id: CARD, agent_machine: null }]);
  // windows, tokenless or older, pushes its claim after dell's last pull.
  const file = join(seed, "doc/todo", name);
  writeFileSync(file, withMachine(readFileSync(file, "utf8"), "windows"));
  run(seed, "commit", "-qam", "chore(todo): claim 007 for windows");
  run(seed, "push", "-q", "origin", "HEAD:main");

  assert.equal(await claim(kanban, args(dell, "dell")), false);
  assert.equal(kanban.cards[0].agent_machine, null, "card left alone");
  assert.equal(run(dell, "status", "--porcelain"), "");
  // A line naming this runner is its own claim, not another's.
  assert.equal(await claim(kanban, args(dell, "windows")), true);
});

test("a named runner without a token claims no Auto task; with one, or alone, it may (#24)", async () => {
  const { claimsAuto } = await import("../src/claim.js");
  assert.equal(claimsAuto({}, "windows"), false);
  assert.equal(claimsAuto({ apiToken: "" }, "windows"), false);
  assert.equal(claimsAuto({ apiToken: "t" }, "windows"), true);
  assert.equal(claimsAuto({}, null), true);
  // "auto": false: only the tasks that name it, token or not (server 059, tservo)
  assert.equal(claimsAuto({ apiToken: "t" }, "tservo", false), false);
  assert.equal(claimsAuto({}, null, false), false);
  assert.equal(claimsAuto({ apiToken: "t" }, "tservo", undefined), true);
});
