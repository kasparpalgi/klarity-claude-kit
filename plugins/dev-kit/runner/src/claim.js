/**
 * "Auto" on a card means "whichever runner is free", not "the Mac".
 *
 * Any runner may take an unaddressed task, but it claims it first — in the Kanban,
 * not in git. A claim used to be a pushed `> Machine:` commit on the base branch
 * (`chore(todo): claim NNN for karel`); once every change became a pull request
 * (tektok-app 184) nothing but finished task bookkeeping may land there.
 *
 * The card's `agent_machine` is set compare-and-swap: the update matches only while
 * the field is empty or already ours, so of two racing runners exactly one gets its
 * row back. A task with no card of its own — a failure CI filed, a review task an
 * agent wrote — is first adopted as a card in TODO; the first card in for its path
 * wins, the same lock `followup.js` files follow-ups with.
 *
 * With no Kanban to lock with, the old pushed claim line is the lock: it touches only
 * the task file, which is bookkeeping even in a pull request repo. A runner with a
 * Kanban reads that line on origin too, just before it claims, since an older or
 * tokenless runner still locks that way (#24).
 */

import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import {
  boardOf,
  cardIdOf,
  cardsAt,
  hasKanban,
  runnerApi,
  titleOf,
} from "./kanban.js";
import { fetchBase } from "./leave.js";
import { machineOf } from "./machine.js";
import { baseBranch, git } from "./repo.js";

/** The card already filed for `path`, the oldest when a race left two. */
export const cardAt = async (kanban, path) =>
  (await cardsAt(kanban, path))[0]?.id ?? null;

/**
 * The card of a task file: the one it names, else the one a runner adopted for its path.
 * Looked up by name only, tektok-app's 601 stayed claimed by a logged-out windows (#57).
 */
export const cardFor = async (kanban, text, path) =>
  cardIdOf(text) ?? (await cardAt(kanban, path));

/** A TODO card for a file that has none; null when the repo has no board to put it on. */
async function adopt(kanban, { repoName, path, text }) {
  const known = await cardAt(kanban, path);
  if (known) return known;
  const board = await boardOf(kanban, repoName);
  const want = kanban.lists.todo.toLowerCase();
  const list = board?.lists.find((l) => l.name.toLowerCase() === want)?.id;
  if (!list) return null;
  const card = await runnerApi(kanban, "createCard", {
    title: titleOf(text, path),
    content: text,
    list_id: list,
    user_id: board.user_id,
    task_file_path: path,
  });
  const first = await cardAt(kanban, path);
  if (first !== card.id) await runnerApi(kanban, "deleteCard", { id: card.id });
  return first;
}

/** `> Machine: me` directly under the tier line — where the Kanban puts it. */
export function withMachine(text, me) {
  const line = `> Machine: ${me}`;
  const runWith = /^> Run with:.*$/m;
  if (runWith.test(text)) return text.replace(runWith, (m) => `${m}\n${line}`);
  return `${line}\n\n${text.replace(/^\s+/, "")}`;
}

/** Commit only `rels` and push them, undone when refused. True once on origin. */
export async function pushFiles(repoPath, rels, message) {
  try {
    await git(["commit", "-m", message, "--", ...rels], repoPath);
  } catch {
    await git(["checkout", "--", ...rels], repoPath);
    return false;
  }
  try {
    await git(["push", "origin", "HEAD"], repoPath);
    return true;
  } catch {
    await git(["reset", "--hard", "HEAD~1"], repoPath);
    return false;
  }
}

/** Claim by pushing a `> Machine:` line; a push is atomic, so one runner lands it. */
async function pushClaim(repoPath, dir, task, me) {
  writeFileSync(task.path, withMachine(readFileSync(task.path, "utf8"), me));
  return pushFiles(
    repoPath,
    [join(dir, task.name)],
    `chore(todo): claim ${task.number} for ${me}`,
  );
}

const swap = async (kanban, id, me) =>
  (await runnerApi(kanban, "claimCard", { id, machine: me })).claimed;

/** The card back on Auto, if `me` holds it: true when it did (handover.js). */
export const release = async (kanban, id, me) =>
  (await runnerApi(kanban, "releaseCard", { id, machine: me })).released;

/**
 * A card that left the agent list goes back on Auto when only this runner's claim
 * pinned it: `text` is the task file the run started from, and no `> Machine:` line
 * there means no person chose one. Left set, moving the card to Backlog and back wrote
 * `> Machine: <this runner>` into the new file, even with this runner offline (#20).
 */
export const unclaim = async (kanban, text, me) =>
  Boolean(me && hasKanban(kanban) && cardIdOf(text) && !machineOf(text)) &&
  (await release(kanban, cardIdOf(text), me).catch(() => false));

/** true or false as the board decides; null when there is no card to lock with. */
async function cardClaim(kanban, { repoName, dir, task, me }) {
  const text = readFileSync(task.path, "utf8");
  const named = cardIdOf(text);
  if (named) {
    if (await swap(kanban, named, me)) return true;
    // A card deleted since the file was written is not another runner's claim.
    if ((await runnerApi(kanban, "cards", { ids: [named] })).length)
      return false;
  }
  const path = join(dir, task.name);
  const id = await adopt(kanban, { repoName, path, text });
  if (!id) return null;
  if (!(await swap(kanban, id, me))) return false;
  // Two inserts in flight can each see their own card first; the later look decides.
  if ((await cardAt(kanban, path)) === id) return true;
  await runnerApi(kanban, "deleteCard", { id });
  return false;
}

/**
 * The other runner origin's copy of the task names in a `> Machine:` line, pushed since
 * our last pull; null when none, or origin cannot be read. A card claim never sees such a
 * lock: windows pushed `claim 548 for windows` after dell won 548's card (#24).
 */
async function pushedBy(repoPath, rel, me) {
  try {
    const ref = await fetchBase(repoPath, await baseBranch(repoPath));
    const who = machineOf(
      (await git(["show", `${ref}:${rel}`], repoPath)).stdout,
    );
    return who && who !== me ? who : null;
  } catch {
    return null;
  }
}

/**
 * Whether this runner may claim an Auto task at all. Without a token it cannot take a
 * card's lock, and the line it would push is one the runners with a token never read:
 * windows ran tektok-app's 548 beside dell that way, after #19 only warned (#24). Such a
 * runner takes only the tasks that name it. One with no name is the only runner there is.
 *
 * `"auto": false` in config.json says the same on purpose: tservo is Tambet's PC, billed to
 * his own Claude account, so it runs only the cards addressed to it (server 059).
 */
export const claimsAuto = (kanban, me, auto) =>
  auto !== false && (!me || hasKanban(kanban));

/** true when this runner now owns the task, false when another one does. */
export async function claim(kanban, { repoPath, repoName, dir, task, me }) {
  if (!hasKanban(kanban)) return pushClaim(repoPath, dir, task, me);
  if (await pushedBy(repoPath, join(dir, task.name), me)) return false;
  const won = await cardClaim(kanban, { repoName, dir, task, me });
  return won ?? pushClaim(repoPath, dir, task, me);
}
