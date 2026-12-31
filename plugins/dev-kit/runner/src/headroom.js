/**
 * How much of this machine's Claude plan is left, asked before a task is taken (#47).
 *
 * A runner used to find its wall only by walking into it. dell claimed a card with
 * too little of its 5-hour window left, hit the wall on attempt 1, and the card said
 * "⏳ Waiting on dell" for an hour while other runners sat idle. `claude -p /usage`
 * answers in a few seconds and spends no tokens: its stream-json carries the plan's
 * meters as `usage_report` (the Agent SDK's experimental `SDKUsageReport`). Without that report
 * (an API key, an older CLI, a token without `user:profile`) the reading is null, and
 * the runner works as it did before.
 */

import { execFile } from "node:child_process";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";
import { git } from "./repo.js";

const run = promisify(execFile);
const ARGS = [
  ...["-p", "/usage", "--output-format", "stream-json", "--verbose"],
  ...["--no-session-persistence", "--strict-mcp-config"],
];
const FRESH_MS = 60_000;
// One minute past the reset, as usage.js waits after the CLI's own message.
const SLACK_MS = 60_000;

/**
 * `{ used, wall }` from `/usage`'s stream-json. `used` (0–1) is the fullest of the
 * plan-wide meters: a meter scoped to one model does not stop the others. `wall` is
 * when a spent meter resets; null while none is spent or usage credits carry on past
 * it. null when there is no report.
 */
export function readRoom(out, now = Date.now()) {
  let report;
  for (const line of out.split("\n")) {
    try {
      report = JSON.parse(line).usage_report?.rate_limits ?? report;
    } catch {}
  }
  const plan = (report?.limits ?? []).filter(
    (r) => !r.scope && Number.isFinite(r.percent),
  );
  if (!plan.length) return null;
  const spent = report.extra_usage?.is_enabled
    ? []
    : plan.filter((r) => r.percent >= 100);
  const resets = spent.map((r) => Date.parse(r.resets_at) || 0);
  const wall = spent.length ? Math.max(...resets) + SLACK_MS : 0;
  return {
    used: Math.max(...plan.map((r) => r.percent)) / 100,
    wall: wall > now ? wall : null,
  };
}

let last = { at: -Infinity, room: null };

/** This machine's plan, asked at most once a minute unless `maxAge` says otherwise. */
export async function headroom(
  now = Date.now(),
  exec = run,
  maxAge = FRESH_MS,
) {
  if (now - last.at < maxAge) return last.room;
  let out = "";
  try {
    const opts = { cwd: tmpdir(), timeout: 30_000, maxBuffer: 8 << 20 };
    out = (await exec("claude", ARGS, opts)).stdout;
  } catch (err) {
    out = err.stdout ?? "";
  }
  last = { at: now, room: readRoom(out, now) };
  return last.room;
}

/**
 * How long a runner leaves an Auto task to the others before claiming it: not at all
 * below half its plan used, then a minute per 10 points. A fresher runner gets there
 * first, and a nearly spent one still takes a task nobody else came for.
 */
export const deferMs = (used) => Math.max(0, used - 0.5) * 600_000;

/** When `task` entered the queue: its file's last commit, the same on every runner. */
export async function queuedAt(repoPath, rel, mtime) {
  const r = await git(["log", "-1", "--format=%ct", "--", rel], repoPath).catch(
    () => ({ stdout: "" }),
  );
  return Number(r.stdout.trim()) * 1000 || mtime;
}

/** Why this runner still leaves `task` to one with more room; null once it may claim. */
export async function leaveAuto(repoPath, dir, task, room, now = Date.now()) {
  const wait = room ? deferMs(room.used) : 0;
  if (!wait) return null;
  const since = await queuedAt(repoPath, join(dir, task.name), task.mtime);
  const left = since + wait - now;
  if (left <= 0) return null;
  return `${task.name} — this plan is ${Math.round(room.used * 100)}% used, so it waits up to ${Math.ceil(left / 60_000)} min for a runner with more room`;
}

/** One line for `--check`. */
export const roomLine = (room, stamp) =>
  `plan: ${room ? `${Math.round(room.used * 100)}% used${room.wall ? `, spent until ${stamp(room.wall)}` : ""}` : "unknown (no /usage report)"}`;
