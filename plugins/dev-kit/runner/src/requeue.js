/**
 * Write the `-TODO` file the Kanban failed to write (#58).
 *
 * robi's 036 was moved to the agent list and addressed to karel, but the browser's request
 * for the file got lost: the repo kept the draft, and karel had nothing to run. The runner
 * already writes these files for Gitea boards (hosted.js), so it does the same here.
 */

import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { plan } from "./hosted.js";
import { commitPush } from "./hostedFiles.js";
import { cardIdOf, runnerApi } from "./kanban.js";
import { git } from "./repo.js";

const HEAD = /^(?:> (?:Run with|Machine|Sessions|Plan first).*\n)*\n*/;
const COMMENTS = /\n+## Card comments\n[\s\S]*$/;

/**
 * The draft while it still holds the card's text, since an agent may have written more in
 * it, under the card's own header, footer and comments; else the text built from the card.
 */
export function queuedText(draft, card) {
  if (!draft.includes(card.text)) return card.body;
  const line = (text, re) => re.exec(text)?.[0];
  const runWith = /^> Run with:.*$/m;
  const issue = /^_GitHub issue #.*$/m;
  const head = [
    line(card.body, runWith) ?? line(draft, runWith),
    line(card.body, /^> Machine:.*$/m),
    line(card.body, /^> Sessions:.*$/m),
    line(card.body, /^> Plan first$/m),
  ];
  const parts = [
    head.filter(Boolean).join("\n"),
    draft.replace(HEAD, "").replace(COMMENTS, "").trimEnd(),
    cardIdOf(draft) !== card.id && line(card.body, /^_From Kanban card.*$/m),
    !issue.test(draft) && line(card.body, issue),
    line(card.body, COMMENTS)?.trim(),
  ];
  return `${parts.filter(Boolean).join("\n\n")}\n`;
}

/**
 * Rename the card's draft to `-TODO` on origin. Returns the new path, or null when another
 * runner or the Kanban got there first. Throws when it cannot be done.
 */
export async function queueDraft(kanban, { repoName, repoPath, dir }, id) {
  const board = await runnerApi(kanban, "hostedCards", { repo: repoName });
  const card = board?.cards.find((c) => c.id === id);
  if (!card || card.list_id !== board.agentList)
    throw new Error("the card is not in the board's agent list");
  await git(["pull", "--ff-only"], repoPath);
  const issue = card.github_issue_number;
  const step = plan(card, readdirSync(join(repoPath, dir)), dir, issue, false);
  if (!step?.from) return null;

  const from = join(repoPath, step.from);
  writeFileSync(from, queuedText(readFileSync(from, "utf8"), card));
  await git(["mv", step.from, step.to], repoPath);
  await git(["add", "--", step.to], repoPath);
  const ref = issue ? ` (#${issue})` : "";
  const refused = await commitPush(
    repoPath,
    `docs(todo): ${step.to} from Kanban${ref}`,
  );
  if (refused) {
    await git(["pull", "--ff-only"], repoPath);
    if (existsSync(join(repoPath, step.to))) return null;
    throw new Error(`push refused (${refused})`);
  }
  await runnerApi(kanban, "updateCard", {
    id,
    set: { task_file_path: step.to },
  });
  // The Kanban's own words, so its next task file leaves them out of the thread.
  const content = `Task file ready: ${step.to}${ref}`;
  const said = await runnerApi(kanban, "comments", { todoId: id, content });
  if (!said.length)
    await runnerApi(kanban, "createComment", {
      todoId: id,
      userId: board.userId,
      content,
    });
  return step.to;
}
