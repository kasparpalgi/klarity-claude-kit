/** Gitea's REST API for a board's repo on a host the Kanban cannot reach (#49). */

import { existsSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const CONFIG =
  process.env.KANBAN_RUNNER_CONFIG ??
  join(dirname(dirname(fileURLToPath(import.meta.url))), "config.json");

/** `host/owner/repo` — a repo on a host other than GitHub. */
export const isHosted = (repoName) =>
  /^[\w-]+(\.[\w-]+)+\/[\w.-]+\/[\w.-]+$/.test(repoName ?? "");

/** `tea`'s own config: the logins Horario's skills use too (#52). */
const TEA = [
  process.env.TEA_CONFIG,
  join(homedir(), "Library/Application Support/tea/config.yml"),
  join(homedir(), ".config/tea/config.yml"),
].filter(Boolean);

/** The token of the `tea` login whose URL is on `host`; null when none is. */
export function teaToken(host, paths = TEA) {
  const file = paths.find((p) => existsSync(p));
  if (!file) return null;
  for (const login of readFileSync(file, "utf8").split(/\n\s*-\s+/)) {
    const url = /^\s*url:\s*"?([^\s"]+)/m.exec(login)?.[1];
    const token = /^\s*token:\s*"?([^\s"]+)/m.exec(login)?.[1];
    if (token && url && new URL(url).host.toLowerCase() === host) return token;
  }
  return null;
}

/**
 * The API token for the repo's host: config.json `gitea: { "<host>": "<token>" }`, else
 * the `tea` login for that host, so one `tea login add` serves agents and runner alike.
 */
export function tokenFor(repoName, path = CONFIG, tea = TEA) {
  const host = repoName.split("/")[0].toLowerCase();
  let token = null;
  try {
    token = JSON.parse(readFileSync(path, "utf8")).gitea?.[host] ?? null;
  } catch {}
  try {
    return token ?? teaToken(host, tea);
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
      `no gitea token for ${repoName.split("/")[0]} — run \`tea login add\` or set config.json gitea`,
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
