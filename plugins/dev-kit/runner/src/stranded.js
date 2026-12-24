/**
 * A card in the agent list whose `-TODO` file never reached the repo (#40).
 *
 * The Kanban writes the file when a card lands in the agent list, fire-and-forget from
 * the browser, so a failed write shows only as a card comment. tekdok-landing's 060
 * (a 422 on the ref update) and 070 (its `-TODO` commit wiped by a CI force push) sat
 * in TODO for hours with nothing but their drafts in the repo: no runner could see them.
 * Every such card still has its draft, so ask the board about each draft's two paths, and
 * write the file ourselves (requeue.js). Only when that fails does a person hear of it (#58).
 */

import { readdirSync } from "node:fs";
import { join } from "node:path";
import { hasKanban, runnerApi } from "./kanban.js";
import { stemOf } from "./queue.js";
import { queueDraft } from "./requeue.js";

/** `dir/NNN-slug.md` and the `-TODO` it would become, for every draft with no -TODO, -DONE or -BLOCKED. */
export function draftPaths(full, dir) {
  const names = readdirSync(full).filter((n) => /^\d+-.+\.md$/i.test(n));
  const queued = new Set(names.filter((n) => stemOf(n) !== n).map(stemOf));
  return names
    .filter((n) => stemOf(n) === n && !queued.has(n.slice(0, -3)))
    .flatMap((n) => [`${dir}/${n}`, `${dir}/${n.slice(0, -3)}-TODO.md`]);
}

/** repo → sightings from its last check: a card mid-write is seen once, a stranded one twice. */
const sighted = new Map();

/** How soon after the first sighting to look again: the Kanban's write takes seconds. */
const RECHECK_MS = 2 * 60_000;

/** repo → when it may ask the board again. Every tick asking for every repo on every
 * runner read ~4M D1 rows a day and used up the Kanban's Free plan (todzz #276). */
const nextAsk = new Map();

/**
 * Queue the cards in the agent list that point at a draft or a missing `-TODO`; log lines.
 * One that cannot be queued pings the phone once (`once(key)` is true the first time ever)
 * and is a person's from then on (`noted(key)`).
 * `everyMs` spaces the board questions per repo.
 */
export async function healStranded(
  kanban,
  { repoName, repoPath, dir },
  { notify, once, noted, queue = queueDraft, everyMs = 0, now = Date.now() },
) {
  if (!hasKanban(kanban)) return [];
  const paths = draftPaths(join(repoPath, dir), dir);
  if (!paths.length) return [];
  if ((nextAsk.get(repoName) ?? 0) > now) return [];
  nextAsk.set(repoName, now + everyMs);
  const agentList = kanban.lists.todo.toLowerCase();
  const cards = (await runnerApi(kanban, "cards", { paths }))
    .filter((c) => c.list?.name?.toLowerCase() === agentList)
    .map((c) => ({ ...c, key: `${repoName}#${c.id}#${c.task_file_path}` }))
    .filter((c) => !noted(c.key));
  const before = sighted.get(repoName) ?? new Set();
  sighted.set(repoName, new Set(cards.map((c) => c.key)));
  const out = [];
  for (const { id, key, task_file_path: path } of cards) {
    if (!before.has(key)) {
      nextAsk.set(repoName, now + Math.min(everyMs, RECHECK_MS));
      continue;
    }
    try {
      const todo = await queue(kanban, { repoName, repoPath, dir }, id);
      if (todo) out.push(`${todo} queued — the Kanban never wrote it`);
    } catch (err) {
      const why = err.stderr?.trim() || err.message;
      once(key);
      await notify(
        "Runner ⚠ card not queued",
        `${repoName} ${path}\n\nThe card is in ${kanban.lists.todo} but the repo has no -TODO file for it, and this runner could not write one: ${why}\n\nMove it out and back to queue it.`,
      );
      out.push(
        `${path}: in ${kanban.lists.todo} with no -TODO file, pinged — ${why}`,
      );
    }
  }
  return out;
}
