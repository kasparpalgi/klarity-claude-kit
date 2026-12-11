import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

process.env.KANBAN_RUNNER_STATE = join(
  mkdtempSync(join(tmpdir(), "peers-")),
  "state.json",
);
process.env.NTFY_TOPIC = "test-topic";
const sent = [];
globalThis.fetch = async (_url, { body }) => {
  sent.push(JSON.parse(body).title);
  return { ok: true };
};
const { reportPeers } = await import("../src/peers.js");

const logged = [];
const sweep = (error) =>
  reportPeers({ dell: { error } }, (line) => logged.push(line));

test("a blip of one sweep is logged but never pinged (#45)", async () => {
  await sweep(null);
  await sweep("no route");
  await sweep(null);
  assert.deepEqual(logged, [
    "🔑 dell unreachable: no route",
    "🔑 dell reachable again",
  ]);
  assert.deepEqual(sent, []);
});

test("a lasting outage pings once, and once when it is over (#45)", async () => {
  for (let i = 0; i < 4; i++) await sweep("no route");
  assert.equal(sent.length, 1);
  assert.match(sent[0], /^Runner ⛔ dell unreachable since \d\d:\d\d$/);
  await sweep(null);
  await sweep(null);
  assert.deepEqual(sent.slice(1), ["Runner ▶ dell reachable again"]);
});
