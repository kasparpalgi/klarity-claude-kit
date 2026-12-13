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
 */

import {
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  writeFileSync,
} from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { runnerApi } from "./kanban.js";
import { git } from "./repo.js";

const CONFIG =
  process.env.KANBAN_RUNNER_CONFIG ??
  join(dirname(dirname(fileURLToPath(import.meta.url))), "config.json");

/** `host/owner/repo` — a repo on a host other than GitHub. */
export const isHosted = (repoName) =>
  /^[\w-]+(\.[\w-]+)+\/[\w.-]+\/[\w.-]+$/.test(repoName ?? "");

/** The API token for the repo's host: config.json `gitea: { "<host>": "<token>" }`. */
export function tokenFor(repoName, path = CONFIG) {
  try {
    const host = repoName.split("/")[0].toLowerCase();
    return JSON.parse(readFileSync(path, "utf8")).gitea?.[host] ?? null;
  } catch {
    return null;
  }
}

/** Gitea's REST API under the repo: `/issues`, `/issues/7/comments`… */
export async function gitea(
  repoName,
  path,
  { method = "GET", body, token = tokenFor(repoName) } = {},
) {
  if (!token)
    throw new Error(
      `no gitea token for ${repoName.split("/")[0]} in config.json`,
    );
  const [host, owner, repo] = repoName.split("/");
  const res = await fetch(
    `https://${host}/api/v1/repos/${owner}/${repo}${path}`,
    {
      method,
      headers: {
        Authorization: `token ${token}`,
        "Content-Type": "application/json",
      },
      body: body && JSON.stringify(body),
      signal: AbortSignal.timeout(30_000),
    },
  );
  if (!res.ok)
    throw new Error(
      `gitea ${method} ${path}: ${res.status} ${(await res.text()).slice(0, 200)}`,
    );
  return res.status === 204 ? null : res.json();
}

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

/** Push the commit, replaying it onto origin once; a commit that will not go is undone. */
async function push(repoPath) {
  const ok = (args) =>
    git(args, repoPath).then(
      () => true,
      () => false,
    );
  if (
    (await ok(["push", "origin", "HEAD"])) ||
    ((await ok(["pull", "--rebase"])) && (await ok(["push", "origin", "HEAD"])))
  )
    return true;
  await ok(["rebase", "--abort"]);
  await git(["reset", "--keep", "HEAD~1"], repoPath);
  return false;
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

/** One pass over the board: issues first, then the agent list's task files. Log lines. */
export async function syncHosted(kanban, { repoName, repoPath, dir }) {
  const board = await runnerApi(kanban, "hostedCards", { repo: repoName });
  if (!board) return [];
  const lines = [];
  const last = board.lists.at(-1)?.id;
  const token = tokenFor(repoName);
  for (const card of board.cards) {
    let issue = card.github_issue_number;
    if (!issue && token && card.list_id !== last)
      issue = await fileIssue(kanban, repoName, card).then(
        (n) => (lines.push(`issue #${n} filed for "${card.title}"`), n),
        (err) => (
          lines.push(`issue for "${card.title}": ${err.message}`),
          null
        ),
      );
    if (card.list_id !== board.agentList) {
      left.add(card.id);
      continue;
    }
    const names = existsSync(join(repoPath, dir))
      ? readdirSync(join(repoPath, dir))
      : [];
    const step = plan(card, names, dir, issue);
    if (!step) continue;
    if (step.from) await git(["mv", step.from, step.to], repoPath);
    else {
      mkdirSync(join(repoPath, dir), { recursive: true });
      writeFileSync(join(repoPath, step.to), step.body);
      await git(["add", step.to], repoPath);
    }
    const ref = issue ? ` (#${issue})` : "";
    await git(
      [
        "commit",
        "-q",
        "--no-verify",
        "-m",
        `docs(todo): ${step.to} from Kanban${ref}`,
      ],
      repoPath,
    );
    if (!(await push(repoPath))) {
      lines.push(`${step.to}: push refused — next tick tries again`);
      continue;
    }
    await runnerApi(kanban, "updateCard", {
      id: card.id,
      set: { task_file_path: step.to },
    });
    left.delete(card.id);
    lines.push(`${step.to} queued from the board`);
  }
  return lines;
}
