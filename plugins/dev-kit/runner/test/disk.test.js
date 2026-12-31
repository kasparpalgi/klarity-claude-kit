import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { checkoutBytes, noRoom } from "../src/disk.js";

const GB = 1024 ** 3;
const repo = mkdtempSync(join(tmpdir(), "disk-"));
const git = (...a) => execFileSync("git", a, { cwd: repo });
git("init", "-q");
writeFileSync(join(repo, "a b.txt"), "x".repeat(1000));
git("add", ".");
git("-c", "user.name=t", "-c", "user.email=t@t", "commit", "-qm", "a");

/** A disk with `free` bytes left, whose npm cache holds `cache`. */
const disk = (free, cache = 0) => {
  const d = { cleared: 0, free: async () => free };
  d.clear = async () => {
    d.cleared++;
    free += cache;
    cache = 0;
  };
  return d;
};
const quiet = () => {};

test("checkoutBytes(): the size of HEAD's files", async () => {
  assert.equal(await checkoutBytes(repo), 1000);
});

test("noRoom(): a roomy disk keeps its npm cache", async () => {
  const d = disk(50 * GB, 12 * GB);
  assert.equal(await noRoom(repo, quiet, { ...d, now: 0 }), null);
  assert.equal(d.cleared, 0);
});

test("noRoom(): a low disk clears npm's cache and the task goes on", async () => {
  const d = disk(0.4 * GB, 12 * GB);
  const r = await noRoom(repo, quiet, { free: d.free, clear: d.clear, now: 0 });
  assert.equal(r, null);
  assert.equal(d.cleared, 1);
});

test("noRoom(): still full says so, and clears once an hour, not every tick", async () => {
  const d = disk(0.4 * GB);
  const at = (now) =>
    noRoom(repo, quiet, { free: d.free, clear: d.clear, now });
  assert.match(await at(3600_000), /disk full: 0\.4 GB free, .* 2\.0 GB/);
  await at(3660_000);
  assert.equal(d.cleared, 1);
  await at(7200_000);
  assert.equal(d.cleared, 2);
});
