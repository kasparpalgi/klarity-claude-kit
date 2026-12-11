import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  deferMs,
  headroom,
  leaveAuto,
  readRoom,
  roomLine,
} from "../src/headroom.js";

const NOW = Date.parse("2026-12-11T21:20:00Z");
const row = (kind, percent, resets_at, scope = null) => ({
  kind,
  group: kind,
  percent,
  resets_at,
  scope,
  severity: "normal",
  is_active: false,
});
// What `claude -p /usage --output-format stream-json --verbose` prints, trimmed.
const stream = (limits, extra = { is_enabled: false }) =>
  [
    JSON.stringify({ type: "system", subtype: "init", tools: ["Bash"] }),
    JSON.stringify({
      type: "assistant",
      usage_report: { rate_limits: { limits, extra_usage: extra } },
    }),
    JSON.stringify({ type: "result", is_error: false, total_cost_usd: 0 }),
  ].join("\n");

test("the fullest plan-wide meter is how much is used", () => {
  const out = stream([
    row("session", 73, "2026-12-11T21:50:00Z"),
    row("weekly_all", 49, "2026-12-12T19:00:00Z"),
    row("weekly_scoped", 98, "2026-12-12T19:00:00Z", { model: {} }),
  ]);
  assert.deepEqual(readRoom(out, NOW), { used: 0.73, wall: null });
});

test("a spent meter is the wall, a minute past its reset", () => {
  const out = stream([
    row("session", 100, "2026-12-11T21:50:00Z"),
    row("weekly_all", 49, "2026-12-12T19:00:00Z"),
  ]);
  const room = readRoom(out, NOW);
  assert.equal(room.used, 1);
  assert.equal(room.wall, Date.parse("2026-12-11T21:51:00Z"));
});

test("no wall when usage credits carry on, or the reset has passed", () => {
  const spent = [row("session", 100, "2026-12-11T21:50:00Z")];
  assert.equal(readRoom(stream(spent, { is_enabled: true }), NOW).wall, null);
  const later = Date.parse("2026-12-11T22:00:00Z");
  assert.equal(readRoom(stream(spent), later).wall, null);
});

test("no report, no reading", () => {
  assert.equal(readRoom("", NOW), null);
  assert.equal(readRoom("not json\n{}", NOW), null);
  assert.equal(readRoom(stream(null), NOW), null);
});

test("an Auto task waits a minute per 10 points used past half", () => {
  assert.equal(deferMs(0.3), 0);
  assert.equal(deferMs(0.5), 0);
  assert.equal(Math.round(deferMs(0.73)), 138_000);
  assert.equal(deferMs(1), 300_000);
});

test("headroom asks claude once a minute, and reads a failure as unknown", async () => {
  let calls = 0;
  const ok = async () => {
    calls++;
    return { stdout: stream([row("session", 40, "2026-12-11T21:50:00Z")]) };
  };
  const t0 = NOW + 10 * 60_000; // past any reading an earlier test left cached
  assert.equal((await headroom(t0, ok)).used, 0.4);
  assert.equal((await headroom(t0 + 30_000, ok)).used, 0.4);
  assert.equal(calls, 1);
  const fails = async () => {
    throw Object.assign(new Error("exit 1"), { stdout: "" });
  };
  assert.equal(await headroom(t0 + 61_000, fails), null);
});

test("leaveAuto counts the wait from the task's commit", async () => {
  const repo = mkdtempSync(join(tmpdir(), "headroom-"));
  const git = (...a) => execFileSync("git", a, { cwd: repo });
  git("init", "-q");
  mkdirSync(join(repo, "doc/todo"), { recursive: true });
  writeFileSync(join(repo, "doc/todo/001-x-TODO.md"), "# X\n");
  git("add", "-A");
  git("-c", "user.name=t", "-c", "user.email=t@t", "commit", "-qm", "001");
  const task = { name: "001-x-TODO.md", mtime: 0 };
  const now = Date.now();
  const line = await leaveAuto(repo, "doc/todo", task, { used: 0.9 }, now);
  assert.match(line, /90% used, so it waits up to 4 min/);
  assert.equal(
    await leaveAuto(repo, "doc/todo", task, { used: 0.3 }, now),
    null,
  );
  assert.equal(await leaveAuto(repo, "doc/todo", task, null, now), null);
  const later = now + 5 * 60_000;
  assert.equal(
    await leaveAuto(repo, "doc/todo", task, { used: 0.9 }, later),
    null,
  );
});

test("roomLine for --check", () => {
  const stamp = () => "12/12/2026, 00:11 EET";
  assert.equal(roomLine({ used: 0.73, wall: null }, stamp), "plan: 73% used");
  assert.equal(
    roomLine({ used: 1, wall: 1 }, stamp),
    "plan: 100% used, spent until 12/12/2026, 00:11 EET",
  );
  assert.equal(roomLine(null, stamp), "plan: unknown (no /usage report)");
});
