/**
 * The task folder keeps its newest finished tasks (#63). At 26 `-DONE.md` files the oldest
 * move to `<task dir>/archive/`, leaving 20, so the move comes once every six tasks and not
 * after each one. Only `-DONE` counts and moves: a `-TODO`, a draft or a `-BLOCKED` a person
 * still owes is open work, whatever its age.
 *
 * What looks for a finished task by name (pr.js, rework.js, hosted.js) reads the archive too,
 * or it would file or queue that task again.
 */

import { existsSync, mkdirSync, readdirSync, renameSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { commitPush } from "./hostedFiles.js";
import { stemOf } from "./queue.js";
import { git } from "./repo.js";

const KEEP = 20;
const MAX = 25;
// Any leading digit: ezysmart-web numbered its split tasks `063.1-slug`.
const DONE = /^\d.*-DONE\.md$/i;

/** The finished task files already in the archive of the task folder `full`. */
export function archived(full) {
  const dir = join(full, "archive");
  return existsSync(dir) ? readdirSync(dir).filter((n) => DONE.test(n)) : [];
}

/** The folder's names, then the archive's as `archive/<name>`: each opens from `full`. */
export const withArchive = (full) => [
  ...readdirSync(full),
  ...archived(full).map((n) => `archive/${n}`),
];

/**
 * The `-DONE` files to move, none up to 25. `at` is name → when it finished: a low number
 * may be an old card that ran again today. One with a `-TODO` or draft of the same stem
 * stays, since it is what keeps that file from running; so does one the archive has.
 */
export function toArchive(names, at, taken = []) {
  const open = new Set(
    names
      .filter((n) => !DONE.test(n))
      .map((n) => stemOf(n).replace(/\.md$/i, "")),
  );
  const done = names.filter(
    (n) => DONE.test(n) && !open.has(stemOf(n)) && !taken.includes(n),
  );
  if (done.length <= MAX) return [];
  const when = (n) => at.get(n) ?? 0;
  return done
    .sort((a, b) => when(b) - when(a) || parseFloat(b) - parseFloat(a))
    .slice(KEEP);
}

/** Name → the last time it was added or renamed to, from git: the same on every runner. */
async function finishedAt(repoPath, dir) {
  const { stdout } = await git(
    [
      "-c",
      "core.quotepath=off",
      "log",
      "--no-renames",
      "--diff-filter=A",
      "--name-only",
      "--format=@%ct",
      "--",
      `:(glob)${dir}/*-DONE.md`,
    ],
    repoPath,
  );
  const at = new Map();
  let time = 0;
  for (const line of stdout.split("\n").filter(Boolean))
    if (line.startsWith("@")) time = Number(line.slice(1));
    else if (!at.has(basename(line))) at.set(basename(line), time);
  return at;
}

/** Session logs are gitignored and per machine, so each runner moves its own. */
async function moveLogs(repoPath, dir) {
  const { stdout } = await git(
    [
      "ls-files",
      "-z",
      "-oi",
      "--exclude-standard",
      "--",
      `:(glob)${dir}/*.log`,
    ],
    repoPath,
  );
  const names = readdirSync(join(repoPath, dir)).filter((n) =>
    /\.md$/i.test(n),
  );
  const live = new Set(names.map((n) => stemOf(n).replace(/\.md$/i, "")));
  const old = new Set(archived(join(repoPath, dir)).map(stemOf));
  for (const f of stdout.split("\0").filter(Boolean)) {
    const stem = basename(f, ".log");
    if (old.has(stem) && !live.has(stem))
      renameSync(
        join(repoPath, f),
        join(repoPath, dirname(f), "archive", basename(f)),
      );
  }
}

/** Archive the oldest finished tasks of a clean, pulled clone and push. Log lines. */
export async function archiveOld(repoPath, dir) {
  const full = join(repoPath, dir);
  if (!existsSync(full)) return [];
  const out = [];
  const names = readdirSync(full);
  // Asked of git only past the limit; without dates, `toArchive` still counts right.
  if (toArchive(names, new Map(), archived(full)).length) {
    const at = await finishedAt(repoPath, dir);
    const old = toArchive(names, at, archived(full));
    mkdirSync(join(full, "archive"), { recursive: true });
    await git(
      ["mv", "--", ...old.map((n) => `${dir}/${n}`), `${dir}/archive/`],
      repoPath,
    );
    const what = `${old.length} finished task file(s)`;
    const refused = await commitPush(
      repoPath,
      `docs(todo): archive ${what}, the newest ${KEEP} stay (runner)`,
    );
    out.push(
      refused
        ? `archive: push refused (${refused})`
        : `${what} → ${dir}/archive/`,
    );
  }
  await moveLogs(repoPath, dir);
  return out;
}
