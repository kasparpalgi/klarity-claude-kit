/** Offboard/onboard: a deleted clone's gitignored secrets, kept until its board is restored. */

import { cpSync, existsSync, rmSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { secretsOf } from "./secrets.js";

/** A removed clone's secrets, waiting for its board to come back (#65). The Mac is the source peers copy from. */
const savedSecretsOf = (repo) =>
  join(
    process.env.KANBAN_RUNNER_ARCHIVE ??
      join(homedir(), ".kanban-runner", "archived"),
    repo.toLowerCase().replace("/", "__"),
  );

/** Copy the clone's secrets aside before it is deleted. Returns how many. */
export async function saveSecrets(repo, dir) {
  const files = Object.keys(await secretsOf(dir));
  for (const f of files) cpSync(join(dir, f), join(savedSecretsOf(repo), f));
  return files.length;
}

/** Put them back into a fresh clone of a restored board, once. */
export function restoreSecrets(repo, dir) {
  const saved = savedSecretsOf(repo);
  if (!existsSync(saved)) return false;
  cpSync(saved, dir, { recursive: true });
  rmSync(saved, { recursive: true, force: true });
  return true;
}
