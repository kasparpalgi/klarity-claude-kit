import { readFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const DEFAULT_PATH = join(
  dirname(dirname(fileURLToPath(import.meta.url))),
  "config.json",
);

const expand = (dir) =>
  resolve(dir.startsWith("~/") ? join(homedir(), dir.slice(2)) : dir);

/**
 * The Kanban's connection from a config file's fields. `appUrl` must be the canonical
 * host: `todzz.eu` redirects to `www.`, and fetch drops `Authorization` when it follows
 * a cross-origin redirect.
 */
export const kanbanOf = (file) => ({
  apiToken: file.apiToken ?? null,
  appUrl: file.appUrl ?? "https://www.todzz.eu",
});

/**
 * `--check` and the daemon say so. Windows had no token after #246 dropped Hasura, so it
 * claimed an Auto task with a pushed line while karel claimed the card: both ran it (#19).
 */
export const kanbanLine = ({ apiToken, appUrl }) =>
  apiToken
    ? `kanban: ${appUrl}`
    : "kanban: OFF — no apiToken: cards never move, and Auto tasks are left to the runners that have one (#24)";

export function loadConfig(
  path = process.env.KANBAN_RUNNER_CONFIG ?? DEFAULT_PATH,
) {
  const file = JSON.parse(readFileSync(path, "utf8"));
  if (!Object.keys(file.repos ?? {}).length)
    throw new Error('config: "repos" is empty');
  return {
    pollSeconds: file.pollSeconds ?? 60,
    checkpointQuietSeconds: file.checkpointQuietSeconds ?? 60,
    // Run Claude in a herdr pane so it is visible/answerable from the phone.
    useHerdr: file.useHerdr ?? false,
    // No phone watching: skip permissions instead of stalling on a prompt.
    unattended: file.unattended ?? false,
    // Also show the herdr pane in claude.ai/code and the Claude app (#85). The
    // session lands in the account this machine is logged in to, hence opt-in.
    remoteControl: file.remoteControl ?? false,
    // Start every session with `claude --chrome`, so /todo can drive the paired Chrome (Claude in
    // Chrome). On by default: without a connected browser the tools just say so.
    chrome: file.chrome ?? true,
    // CodeGraph's index for a repo with this many tracked source files (codegraph.js). 0: never.
    codegraphMinFiles: file.codegraphMinFiles ?? 200,
    // Send `> Machine: cloud` tasks to Claude Code cloud sessions (#86). They run on
    // this machine's account, so set it on one runner only: two would both send them.
    cloud: file.cloud ?? false,
    // At the usage wall, put this machine's tasks back on Auto for a free runner
    // (handover.js). Off where the board pins someone's cards to this machine.
    handOver: file.handOver ?? false,
    taskMinutes: file.taskMinutes ?? 240,
    // Who picks model + effort for a card left on Auto (classify.js). The call is
    // tiny, so the strongest non-Fable model is the default judge.
    classifier: file.classifier ?? "Opus / low",
    blockedMinutes: file.blockedMinutes ?? 30,
    // This computer's id. Unset means "the only machine" — take every task.
    // Set, and it takes tasks naming it plus unaddressed ones it claims (claim.js).
    machine: file.machine ?? null,
    // false: claim no Auto task, run only the ones that name this machine. For a PC on
    // someone else's Claude account (tservo, server 059), which must not take Kaspar's cards.
    auto: file.auto ?? true,
    // Every runner id on the board. Listed, a task addressed to none of them is
    // reported once instead of waiting silently (machine.js `nobodys`).
    machines: file.machines ?? [],
    // How often the daemon adopts newly connected boards. 0 turns it off and
    // `npm run onboard` goes back to being the only way in.
    onboardMinutes: file.onboardMinutes ?? 5,
    // How often each repo asks the board for cards stranded without a -TODO file
    // (stranded.js). Every tick, it used up the Kanban's D1 read allowance.
    strandedMinutes: file.strandedMinutes ?? 15,
    // host → runner folder there. Only the source machine lists any, so only it
    // pushes secrets (secrets.js).
    peers: file.peers ?? {},
    // Repos whose every change is a pull request: their tasks' worktrees ship as a
    // PR and finish when it merges (pr.js, worktree.js); every other repo's land on
    // the base branch (land.js). A repo with no
    // merge job must stay off this list, or its tasks would never finish.
    pullRequests: (file.pullRequests ?? []).map((r) => r.toLowerCase()),
    // Closing the card is optional: without an apiToken the runner just does the
    // files, exactly as before. The token is the Kanban's RUNNER_API_TOKEN.
    kanban: {
      ...kanbanOf(file),
      lists: {
        todo: "TODO",
        doing: "Doing",
        review: "Review",
        backlog: "Backlog",
        ...(file.lists ?? {}),
      },
    },
    repos: Object.fromEntries(
      Object.entries(file.repos ?? {}).map(([name, dir]) => [
        name,
        expand(dir),
      ]),
    ),
  };
}

/** True when `repoName` works through pull requests rather than pushes to its base. */
export const prFlow = (cfg, repoName) =>
  cfg.pullRequests.includes(repoName.toLowerCase());
