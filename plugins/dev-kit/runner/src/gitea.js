/** Gitea's REST API for a board's repo on a host the Kanban cannot reach (#49). */

import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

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
