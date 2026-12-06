import { test } from "node:test";
import assert from "node:assert/strict";

process.env.NTFY_TOPIC = "test-topic";
const sent = [];
globalThis.fetch = async (_url, { body }) => {
  sent.push(JSON.parse(body));
  return { ok: true };
};
const { hold, flush } = await import("../src/notify.js");

test("held repo flips go out as one note per title, not one per repo (#42)", async () => {
  hold("Runner ▶ unblocked", "a/one is running again.");
  hold("Runner ▶ unblocked", "a/two is running again.");
  hold("Runner ⛔ blocked", "a/three — cannot reach origin");
  await flush();
  assert.deepEqual(
    sent.map((m) => [m.title, m.message]),
    [
      [
        "Runner ▶ unblocked ×2",
        "a/one is running again.\na/two is running again.",
      ],
      ["Runner ⛔ blocked", "a/three — cannot reach origin"],
    ],
  );
  await flush();
  assert.equal(sent.length, 2, "a flush sends nothing twice");
});
