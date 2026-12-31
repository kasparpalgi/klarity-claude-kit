/**
 * Room on the disk before a task's worktree is made. dell filled up on 01/01/2027:
 * supilinn-race's 1.2 GB checkout failed with 428 MB free, so 009 and then its fixer
 * lost both attempts without a session ever opening, while npm's download cache held
 * 12 GB. npm never prunes that cache, so a low disk clears it here; it holds nothing
 * npm cannot fetch again.
 */

import { execFile } from "node:child_process";
import { statfs } from "node:fs/promises";
import { homedir } from "node:os";
import { promisify } from "node:util";
import { git } from "./repo.js";

const run = promisify(execFile);
const GB = 1024 ** 3;
/** Under this the npm cache goes. */
const LOW = 10 * GB;
/** Left over once the checkout is made: `npm ci`, a build, the session's own files. */
const SPARE = 2 * GB;
const CLEAN_EVERY_MS = 3600_000;

const freeBytes = async () => {
  const s = await statfs(homedir());
  return s.bavail * s.bsize;
};

const clearNpm = () =>
  run("npm", ["cache", "clean", "--force"], { timeout: 300_000 });

/** What a checkout of HEAD takes. */
export async function checkoutBytes(repoPath) {
  const { stdout } = await git(["ls-tree", "-r", "-l", "HEAD"], repoPath);
  return stdout
    .split("\n")
    .reduce((sum, l) => sum + (Number(l.split(/\s+/)[3]) || 0), 0);
}

let cleanedAt = -Infinity;

/** Null when a checkout of `repoPath` fits, else why it does not. */
export async function noRoom(
  repoPath,
  log,
  { free = freeBytes, clear = clearNpm, now = Date.now() } = {},
) {
  let left = await free();
  if (left < LOW && now - cleanedAt >= CLEAN_EVERY_MS) {
    cleanedAt = now;
    await clear().catch((err) =>
      log(`npm cache not cleared: ${err.message.slice(0, 200)}`),
    );
    const after = await free();
    log(`disk low: ${gb(left)} free, ${gb(after)} with npm's cache cleared`);
    left = after;
  }
  const need = (await checkoutBytes(repoPath)) + SPARE;
  return left < need
    ? `disk full: ${gb(left)} free, this task needs ${gb(need)}`
    : null;
}

const gb = (bytes) => `${(bytes / GB).toFixed(1)} GB`;
