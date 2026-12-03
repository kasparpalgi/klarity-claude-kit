/**
 * A card in the agent list whose `-TODO` file never reached the repo (#40).
 *
 * The Kanban writes the file when a card lands in the agent list, fire-and-forget from
 * the browser, so a failed write shows only as a card comment. tekdok-landing's 060
 * (a 422 on the ref update) and 070 (its `-TODO` commit wiped by a CI force push) sat
 * in TODO for hours with nothing but their drafts in the repo: no runner could see them.
 * Every such card still has its draft, so ask the board about each draft's two paths.
 */

import { readdirSync } from "node:fs";
import { join } from "node:path";
import { hasKanban, runnerApi } from "./kanban.js";
import { stemOf } from "./queue.js";

/** `dir/NNN-slug.md` and the `-TODO` it would become, for every draft with no -TODO, -DONE or -BLOCKED. */
export function draftPaths(full, dir) {
  const names = readdirSync(full).filter((n) => /^\d+-.+\.md$/i.test(n));
  const queued = new Set(names.filter((n) => stemOf(n) !== n).map(stemOf));
  return names
    .filter((n) => stemOf(n) === n && !queued.has(n.slice(0, -3)))
    .flatMap((n) => [`${dir}/${n}`, `${dir}/${n.slice(0, -3)}-TODO.md`]);
}

/** Sightings from the last tick: a card mid-write is seen once, a stranded one twice. */
const sighted = new Set();

/**
 * Lines for the cards in the agent list that point at a draft or a missing `-TODO`.
 * `once(key)` is true the first time ever, so each card pings the phone once.
 */
export async function warnStranded(
  kanban,
  { repoName, repoPath, dir },
  { notify, once },
) {
  if (!hasKanban(kanban)) return [];
  const paths = draftPaths(join(repoPath, dir), dir);
  if (!paths.length) return [];
  const agentList = kanban.lists.todo.toLowerCase();
  const cards = (await runnerApi(kanban, "cards", { paths })).filter(
    (c) => c.list?.name?.toLowerCase() === agentList,
  );
  const out = [];
  for (const { id, task_file_path: path } of cards) {
    const key = `${repoName}#${id}#${path}`;
    if (!sighted.has(key)) {
      sighted.add(key);
      continue;
    }
    if (!once(key)) continue;
    await notify(
      "Runner ⚠ card not queued",
      `${repoName} ${path}\n\nThe card is in ${kanban.lists.todo} but the repo has no -TODO file for it, so no runner will start it. Move it out and back to queue it.`,
    );
    out.push(`${path}: in ${kanban.lists.todo} with no -TODO file — pinged`);
  }
  return out;
}
