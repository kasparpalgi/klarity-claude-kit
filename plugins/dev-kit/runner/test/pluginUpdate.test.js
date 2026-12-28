import assert from "node:assert";
import { readFileSync } from "node:fs";
import test from "node:test";
import { pluginLine, updatePlugin } from "../src/pluginUpdate.js";

const current = JSON.parse(
  readFileSync(new URL("../../.claude-plugin/plugin.json", import.meta.url)),
).version;

/** A `claude` CLI with this user-level version, next to an old project-level install. */
function fakeClaude(installed, { updatesTo = current, fail } = {}) {
  const calls = [];
  const exec = async (_bin, args) => {
    const cmd = args.join(" ");
    if (cmd === "plugin list --json") {
      const list = [
        { id: "dev-kit@klarity", scope: "project", version: "0.1.0" },
      ];
      if (installed)
        list.push({ id: "dev-kit@klarity", scope: "user", version: installed });
      return { stdout: JSON.stringify(list) };
    }
    calls.push(cmd);
    if (fail) throw new Error(fail);
    if (cmd.startsWith("plugin update")) installed = updatesTo;
    return { stdout: "" };
  };
  return { exec, calls };
}

test("an older user install is updated, marketplace first", async () => {
  const { exec, calls } = fakeClaude("0.9.0");
  assert.match(await updatePlugin(exec), new RegExp(`0\\.9\\.0 → ${current}`));
  assert.deepEqual(calls, [
    "plugin marketplace update klarity",
    "plugin update dev-kit@klarity --scope user",
  ]);
});

test("a current or newer install is left alone", async () => {
  for (const v of [current, "999.0.0"]) {
    const { exec, calls } = fakeClaude(v);
    assert.equal(await updatePlugin(exec), null);
    assert.deepEqual(calls, []);
  }
});

test("a failed, empty or impossible update throws, for the runner to log", async () => {
  const down = fakeClaude("0.9.0", { fail: "network down" });
  await assert.rejects(updatePlugin(down.exec), /network down/);
  const noop = fakeClaude("0.9.0", { updatesTo: "0.9.0" });
  await assert.rejects(updatePlugin(noop.exec), /still 0\.9\.0/);
  await assert.rejects(updatePlugin(fakeClaude(null).exec), /not installed/);
});

test("--check names both versions, and never throws", async () => {
  assert.equal(
    await pluginLine(fakeClaude("0.9.0").exec),
    `plugin: dev-kit 0.9.0 installed, ${current} current — BEHIND`,
  );
  assert.doesNotMatch(await pluginLine(fakeClaude(current).exec), /BEHIND/);
  const broken = async () => {
    throw new Error("no claude");
  };
  assert.match(await pluginLine(broken), /no claude/);
});
