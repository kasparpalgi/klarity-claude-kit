/**
 * Pull requests on a Gitea host (#52), in the shapes the `gh` calls in pr.js,
 * worktree.js and rework.js return, so the PR flow does not need to know the host.
 *
 * Gitea's draft is a `WIP:` title. No merge job merges a ready PR there: a person does,
 * once CI passes, so the runner files no "green but not merged" task for it.
 */

import { gitea } from "./gitea.js";

export const WIP = "WIP: ";

/** A PR on another host than GitHub, by its web URL. */
export const onGitea = (url) => !!url && !/^https:\/\/github\.com\//.test(url);

/** `owner/repo` for tea's `-r`, from `https://host/owner/repo/pulls/7`. */
export const teaRepo = (url) =>
  /^https?:\/\/[^/]+\/([^/]+\/[^/]+)\//.exec(url)?.[1];

/** The review task's last step on Gitea: no merge job there, a person merges. */
export const teaReady = (pr) => `Summarize the review as a PR comment
(\`tea comment -r ${teaRepo(pr.url)} ${pr.number} '…'\`: findings, what was fixed, what was not and why), then
mark it ready by dropping \`${WIP.trim()}\` from its title (\`tea pulls edit -r ${teaRepo(pr.url)} ${pr.number} --title '…'\`).
CI checks it and a person merges it. Done means ready to merge.`;
const isWip = (title) => /^\s*(WIP:|\[WIP\])/i.test(title ?? "");

const shape = (p) => ({
  number: p.number,
  title: p.title,
  body: p.body ?? "",
  url: p.html_url,
  headRefName: p.head?.ref,
  isDraft: p.draft ?? isWip(p.title),
  labels: (p.labels ?? []).map((l) => ({ name: l.name })),
  createdAt: p.created_at,
  mergedAt: p.merged_at,
  statusCheckRollup: [],
});

const files = async (repo, n) =>
  (await gitea(repo, `/pulls/${n}/files?limit=100`)).map((f) => ({
    path: f.filename,
  }));

const withFiles = (repo, list) =>
  Promise.all(
    list.map(async (p) => ({
      ...shape(p),
      files: await files(repo, p.number),
    })),
  );

/** pr.js `prs()`: open PRs and the recently merged ones, with their files. */
export async function listPrs(repo) {
  const open = await gitea(repo, "/pulls?state=open&limit=50");
  const closed = await gitea(
    repo,
    "/pulls?state=closed&sort=recentupdate&limit=20",
  );
  return {
    open: await withFiles(repo, open),
    merged: await withFiles(
      repo,
      closed.filter((p) => p.merged),
    ),
  };
}

/** The open PR whose head is `branch`, or null. */
export async function openPrOf(repo, branch) {
  const open = await gitea(repo, "/pulls?state=open&limit=50");
  const pr = open.find((p) => p.head?.ref === branch);
  return pr ? shape(pr) : null;
}

/** A draft PR: `{ pr, url }`. */
export async function createDraft(repo, { base, head, title, body }) {
  const p = await gitea(repo, "/pulls", {
    method: "POST",
    body: { base, head, title: `${WIP}${title}`, body },
  });
  return { pr: p.number, url: p.html_url };
}

/** `gh pr ready --undo`: back to a draft. */
export async function unready(repo, pr) {
  if (isWip(pr.title)) return;
  await gitea(repo, `/pulls/${pr.number}`, {
    method: "PATCH",
    body: { title: `${WIP}${pr.title}` },
  });
}

export const comment = (repo, n, body) =>
  gitea(repo, `/issues/${n}/comments`, { method: "POST", body: { body } });

/** pr.js `waiting()`: a merged PR or a closed issue. */
export async function landed(repo, n) {
  const issue = await gitea(repo, `/issues/${n}`);
  return issue.pull_request
    ? Boolean(issue.pull_request.merged)
    : issue.state === "closed";
}

const author = (u) => ({
  __typename: /\[bot\]$/.test(u?.login ?? "") ? "Bot" : "User",
  login: u?.login ?? "ghost",
});

/** Review comments on one spot of one file, oldest first, as a GitHub thread. */
function threads(comments) {
  const byPlace = new Map();
  for (const c of [...comments].sort((a, b) =>
    a.created_at.localeCompare(b.created_at),
  )) {
    const key = `${c.path}:${c.position || c.original_position}`;
    if (!byPlace.has(key)) byPlace.set(key, []);
    byPlace.get(key).push(c);
  }
  return [...byPlace.values()].map((cs) => ({
    id: String(cs[0].id),
    isResolved: Boolean(cs[0].resolver),
    path: cs[0].path,
    line: cs[0].position || cs[0].original_position || null,
    comments: {
      nodes: cs.map((c) => ({
        author: author(c.user),
        body: c.body,
        createdAt: c.created_at,
        url: c.html_url,
      })),
    },
  }));
}

/** rework.js `feedback()`: each runner PR with its reviews and threads. */
export async function prFeedback(repo) {
  const open = await gitea(repo, "/pulls?state=open&limit=50");
  const out = [];
  for (const p of open.filter((p) => /^todo\//.test(p.head?.ref ?? ""))) {
    const reviews = (await gitea(repo, `/pulls/${p.number}/reviews`)).filter(
      (r) => !r.dismissed,
    );
    const comments = [];
    for (const r of reviews.filter((r) => r.comments_count))
      comments.push(
        ...(await gitea(repo, `/pulls/${p.number}/reviews/${r.id}/comments`)),
      );
    const latest = new Map(reviews.map((r) => [r.user?.login, r]));
    const [head] = await gitea(
      repo,
      `/commits?sha=${p.head.sha}&limit=1&stat=false&verification=false&files=false`,
    );
    out.push({
      ...shape(p),
      files: { nodes: await files(repo, p.number) },
      commits: {
        nodes: [{ commit: { committedDate: head?.commit?.committer?.date } }],
      },
      latestReviews: {
        nodes: [...latest.values()].map((r) => ({
          author: author(r.user),
          state: r.state === "REQUEST_CHANGES" ? "CHANGES_REQUESTED" : r.state,
          submittedAt: r.submitted_at,
          body: r.body ?? "",
          url: r.html_url,
        })),
      },
      reviewThreads: { nodes: threads(comments) },
    });
  }
  return out;
}
