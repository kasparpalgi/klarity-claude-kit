/**
 * Boards on a git host the Kanban cannot reach (#49): a Gitea on a private network.
 *
 * Such a board names its repo `host/owner/repo`. The Kanban runs on Cloudflare, so for
 * a GitHub repo it writes the task file and opens the issue itself; for this one the
 * runner on a machine inside the network does both, every tick, from `hostedCards`:
 * every open card off the last list gets a Gitea issue, and every agent-list card a
 * `-TODO.md` — the same text the Kanban would have written. From there it is an ordinary
 * task: the tick that wrote the file runs it, and closing the issue is reportToIssue's.
 *
 * The Kanban writes a file when a card *moves*; a poll only sees where cards *are*. A
 * card still in the agent list after its run would be queued again forever, so a
 * finished file is queued again only for a card seen outside the list since (`left`).
 * Unqueue, delete and the comment thread are hostedFiles.js and hostedComments.js (#50).
 */

import { existsSync, mkdirSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { archived } from "./archive.js";
import { gitea, tokenFor } from "./gitea.js";
import { syncComments } from "./hostedComments.js";
import { commitPush, dropDeleted, unqueue } from "./hostedFiles.js";
import { runnerApi } from "./kanban.js";
import { git } from "./repo.js";

const pad = (n) => String(n).padStart(3, "0");

/** The issue's number when no file holds it, else one past the highest — as the Kanban. */
export function nextNumber(names, issue) {
  const used = names
    .map((n) => Number(/^(\d+)-/.exec(n)?.[1]))
    .filter(Number.isInteger);
  if (issue && !used.includes(issue)) return pad(issue);
  return pad(Math.max(0, ...used) + 1);
}

const ISSUE_LINE = (n) =>
  `_GitHub issue #${n} — end the commit subject with \`(#${n})\`._`;

/** The body with the issue line issue.js reads, when the Kanban built it before the issue. */
export const withIssue = (body, n) =>
  !n || /^_GitHub issue #/m.test(body)
    ? body
    : `${body.trimEnd()}\n\n${ISSUE_LINE(n)}\n`;

/** Card ids seen outside the agent list since their file was last written. */
const left = new Set();

/**
 * What a card in the agent list needs: null when its file is already queued (or
 * finished and the card never left), else `{ from, to, body }` — `from` an existing
 * draft or finished file to rename, `body` a fresh file's text.
 */
export function plan(card, names, dir, issue, seenOut = left.has(card.id)) {
  const known = card.task_file_path?.split("/").pop() ?? null;
  const stem = known?.replace(/(-(TODO|DONE|BLOCKED))?\.md$/i, "");
  const has = (suffix) => stem && names.includes(`${stem}${suffix}.md`);
  if (has("-TODO")) return null;
  if (has("-DONE") || has("-BLOCKED")) {
    if (!seenOut) return null;
    if (has("-BLOCKED"))
      return {
        from: `${dir}/${stem}-BLOCKED.md`,
        to: `${dir}/${stem}-TODO.md`,
      };
  } else if (has(""))
    return { from: `${dir}/${stem}.md`, to: `${dir}/${stem}-TODO.md` };
  return {
    to: `${dir}/${nextNumber(names, issue)}-${card.slug}-TODO.md`,
    body: withIssue(card.body, issue),
  };
}

async function fileIssue(kanban, repoName, card) {
  const issue = await gitea(repoName, "/issues", {
    method: "POST",
    body: {
      title: card.title,
      body: `${card.text}\n\n_From Kanban card \`${card.id}\`._`.trim(),
    },
  });
  await runnerApi(kanban, "updateCard", {
    id: card.id,
    set: {
      github_issue_number: issue.number,
      github_url: issue.html_url,
      github_synced_at: new Date().toISOString(),
    },
  });
  return issue.number;
}

/** One pass over the board: issues, the agent list's files, comments, deletions. */
export async function syncHosted(kanban, { repoName, repoPath, dir }) {
  const board = await runnerApi(kanban, "hostedCards", { repo: repoName });
  if (!board) return [];
  const lines = [];
  const fail = (what) => (err) => lines.push(`${what}: ${err.message}`);
  const last = board.lists.at(-1)?.id;
  const token = tokenFor(repoName);
  const issueApi = (path, opts) => gitea(repoName, path, opts);
  const host = `https://${repoName.split("/")[0].toLowerCase()}/`;
  const ours = (card) => card.github_url?.toLowerCase().startsWith(host);
  const full = join(repoPath, dir);
  const names = () =>
    existsSync(full) ? [...readdirSync(full), ...archived(full)] : [];
  for (const card of board.cards) {
    let issue = card.github_issue_number;
    if (!issue && token && card.list_id !== last)
      issue = await fileIssue(kanban, repoName, card).then(
        (n) => (lines.push(`issue #${n} filed for "${card.title}"`), n),
        (err) => (fail(`issue for "${card.title}"`)(err), null),
      );
    // Only an issue on this host: a card moved here from a GitHub board keeps its own.
    if (ours(card) && token && card.list_id !== last)
      await syncComments(kanban, issueApi, { card, userId: board.userId }).then(
        (l) => lines.push(...l),
        fail(`#${issue} comments`),
      );
    if (card.list_id !== board.agentList) {
      left.add(card.id);
      const line = await unqueue(
        kanban,
        { repoPath, dir, names: names() },
        card,
      ).catch(fail(card.task_file_path));
      if (typeof line === "string") lines.push(line);
      continue;
    }
    const step = plan(card, names(), dir, issue);
    if (!step) continue;
    if (step.from) await git(["mv", step.from, step.to], repoPath);
    else {
      mkdirSync(join(repoPath, dir), { recursive: true });
      writeFileSync(join(repoPath, step.to), step.body);
      await git(["add", step.to], repoPath);
    }
    const ref = issue ? ` (#${issue})` : "";
    const refused = await commitPush(
      repoPath,
      `docs(todo): ${step.to} from Kanban${ref}`,
    );
    if (refused) {
      lines.push(
        `${step.to}: push refused (${refused}) — next tick tries again`,
      );
      continue;
    }
    await runnerApi(kanban, "updateCard", {
      id: card.id,
      set: { task_file_path: step.to },
    });
    left.delete(card.id);
    lines.push(`${step.to} queued from the board`);
  }
  const onBoard = new Set(board.cards.map((c) => c.id));
  await dropDeleted(kanban, issueApi, {
    repoPath,
    dir,
    names: names(),
    onBoard,
  }).then((l) => lines.push(...l), fail("deleted cards"));
  return lines;
}
