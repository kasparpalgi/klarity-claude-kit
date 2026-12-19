import { beforeEach, test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const FILE = join(mkdtempSync(join(tmpdir(), "login-")), "state.json");
process.env.KANBAN_RUNNER_STATE = FILE;
const state = await import("../src/state.js");
const { checkLogin, loginLine, lostWhy, pingLost, readLogin } =
  await import("../src/login.js");

const HOUR = 3600_000;
const OUT = { loggedIn: false, endsAt: null };
const IN = { loggedIn: true, endsAt: null };
const stamp = (ms) => new Date(ms).toISOString();

/** One tick's check on `mac`: `status` from the CLI, `room` from /usage. */
async function tick(status, { room = null, now = Date.now() } = {}) {
  const pings = [];
  const logs = [];
  await checkLogin("mac", {
    log: (l) => logs.push(l),
    stamp,
    now,
    read: async () => status,
    room: async () => room,
    send: async (title) => pings.push(title),
  });
  return { pings, logs };
}

beforeEach(() => rmSync(FILE, { force: true }));

test("reads the login, its end, and a logged-out exit code; else unknown", async () => {
  const says = (stdout) => async () => ({ stdout });
  assert.deepEqual(
    await readLogin(
      says('{"loggedIn":true,"loginExpiresAt":"2026-12-25T10:04:32.332Z"}'),
    ),
    { loggedIn: true, endsAt: Date.parse("2026-12-25T10:04:32.332Z") },
  );
  const exits = async () => {
    throw Object.assign(new Error("exit 1"), { stdout: '{"loggedIn":false}' });
  };
  assert.deepEqual(await readLogin(exits), OUT);
  assert.equal(await readLogin(says("Unknown command: auth")), null);
  assert.equal(await readLogin(says("{}")), null);
});

test("logged out stops the runner before it claims, and the login starts it at once", async () => {
  const { pings } = await tick(OUT);
  assert.deepEqual(pings, ["Runner 🔑 logged out"]);
  assert.ok(state.cooldownUntil() > Date.now());
  assert.equal(state.cooldownWhy(), lostWhy("mac"));
  const { logs } = await tick(IN);
  assert.equal(state.cooldownUntil(), 0);
  assert.match(logs[0], /logged in again/);
});

test("a login does not lift a usage limit", async () => {
  const until = Date.now() + HOUR;
  state.setCooldown(until, "usage limit");
  await tick(IN);
  assert.equal(state.cooldownUntil(), until);
});

test("a wrong `logged out` never stops a machine whose /usage answers", async () => {
  const { pings } = await tick(OUT, { room: { used: 0.4, wall: null } });
  assert.equal(state.cooldownUntil(), 0);
  assert.deepEqual(pings, []);
});

test("an older CLI changes nothing", async () => {
  assert.deepEqual(await tick(null), { pings: [], logs: [] });
  assert.equal(state.cooldownUntil(), 0);
});

test("the phone hears a lost login every morning, not once and not every retry", async () => {
  const at = (d, h) => new Date(2026, 10, d, h).getTime();
  const sent = [];
  const send = async (title) => sent.push(title);
  for (const now of [at(26, 14), at(26, 23), at(27, 3)])
    await pingLost("windows", { now, send });
  assert.equal(sent.length, 1, "one for the day and the night after it");
  await pingLost("windows", { now: at(27, 9), send });
  assert.equal(sent.length, 2);
});

test("warns from six days before a login's last date, once a day", async () => {
  const now = Date.now();
  const ends = (days) => ({ loggedIn: true, endsAt: now + days * 24 * HOUR });
  assert.deepEqual((await tick(ends(7), { now })).pings, []);
  assert.deepEqual((await tick(ends(5), { now })).pings, [
    "Runner 🔑 login ends soon",
  ]);
  assert.deepEqual((await tick(ends(5), { now })).pings, []);
});

test("--check says when the login ends", () => {
  assert.match(loginLine({ loggedIn: true, endsAt: 0 }, stamp), /ok$/);
  assert.match(loginLine({ loggedIn: true, endsAt: 5 }, stamp), /ends by 1970/);
  assert.match(loginLine(OUT, stamp), /LOGGED OUT/);
  assert.match(loginLine(null, stamp), /unknown/);
});
