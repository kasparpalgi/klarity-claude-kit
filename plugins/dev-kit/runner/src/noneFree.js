/**
 * An Auto card that no runner can take says so (#57).
 *
 * job's three cards sat in TODO with no word on them while karel, dell and mate waited out
 * one shared usage limit and the Mac and windows were logged out. Each runner knew its own
 * half and wrote it only in its own log, so "doesn't pick up" took an ssh round to explain.
 * Now every stopped runner adds its reason to one line on the card:
 *
 *   ⏳ Waiting on a free runner since 16:20 · dell: usage limit, back 19:21 · mac: Claude login expired …
 *
 * Only after ten minutes in the queue: by then a free runner would have claimed it.
 */

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { cardFor } from "./claim.js";
import { queuedAt } from "./headroom.js";
import { boardOf, hasKanban, runnerApi } from "./kanban.js";
import { STATUS, hhmm } from "./status.js";

const HEAD = "⏳ Waiting on a free runner since";
const GRACE_MS = 10 * 60_000;

/** The card's line with this machine's part added, or replaced; the others' stay. */
export function noneFreeLine(was, machine, note, now = Date.now()) {
  const [head, ...parts] = was?.startsWith(HEAD)
    ? was.split(" · ")
    : [`${HEAD} ${hhmm(now)}`];
  const others = parts.filter((p) => !p.startsWith(`${machine}: `));
  return [head, ...others, `${machine}: ${note}`].join(" · ");
}

/** `repo#stem#note` already written: one board question per task and reason. */
const told = new Set();

export async function sayNoneFree(
  kanban,
  { repoName, repoPath, dir, tasks, machine, note, log, now = Date.now() },
) {
  if (!hasKanban(kanban)) return;
  for (const t of tasks) {
    const key = `${repoName}#${t.stem}#${note}`;
    if (told.has(key)) continue;
    const path = join(dir, t.name);
    const since = await queuedAt(repoPath, path, t.mtime);
    if (now - since < GRACE_MS) continue;
    told.add(key);
    try {
      const todoId = await cardFor(kanban, readFileSync(t.path, "utf8"), path);
      if (todoId) await write(kanban, { repoName, todoId, machine, note, now });
    } catch (err) {
      log?.(`  status comment: ${err.message}`);
    }
  }
}

async function write(kanban, { repoName, todoId, machine, note, now }) {
  const userId = (await boardOf(kanban, repoName))?.user_id;
  if (!userId) return;
  const comments = await runnerApi(kanban, "comments", { todoId, userId });
  const last = comments.find((c) => STATUS.test(c.content ?? ""));
  // Running, asking or failed somewhere: that line says more than ours.
  if (last && !/^[⏳■]/u.test(last.content)) return;
  const waiting = last?.content.startsWith("⏳") ? last : null;
  const content = noneFreeLine(waiting?.content, machine, note, now);
  await (waiting
    ? runnerApi(kanban, "updateComment", { id: waiting.id, content })
    : runnerApi(kanban, "createComment", { todoId, userId, content }));
}
