import { test } from "node:test";
import assert from "node:assert/strict";
import { execSync } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { isSecret, parseSums, stale } from "../src/secrets.js";
import {
  KEYS_SED,
  holdBack,
  parseKeys,
  peerOnlyKeys,
} from "../src/secretKeys.js";

test("isSecret: .env files and the two named extras, never the templates", () => {
  for (const p of [
    ".env",
    ".env.local",
    ".env.test",
    "codegen/.env",
    "hasura/config.yaml",
    ".secrets/",
  ])
    assert.ok(isSecret(p), p);
  for (const p of [
    ".env.example",
    "app/.env.sample",
    "node_modules/",
    "config.yaml",
    "x/hasura/config.yaml",
    "src/env.ts",
  ])
    assert.ok(!isSecret(p), p);
});

const A = "a".repeat(64);
const B = "b".repeat(64);

test("parseSums: per repo index, clone marker and hashes", () => {
  const out = parseSums(
    `0 ok\n0 ${A}  .env\n0 ${B}  .secrets/key.json\n2 ok\nnoise\n`,
  );
  assert.deepEqual(out[0], {
    ok: true,
    sums: { ".env": A, ".secrets/key.json": B },
  });
  assert.equal(out[1], undefined); // no clone there: nothing printed
  assert.deepEqual(out[2], { ok: true, sums: {} });
});

test("stale: missing or different on the peer; peer-only files ignored", () => {
  assert.deepEqual(
    stale({ ".env": A, ".env.local": A }, { ".env": A, ".env.peer": B }),
    [".env.local"],
  );
  assert.deepEqual(stale({ ".env": A }, { ".env": B }), [".env"]);
  assert.deepEqual(stale({ ".env": A }, { ".env": A }), []);
});

test("peerOnlyKeys: names the peer has and the Mac lacks, no values", () => {
  const mac = "A=1\nexport B=2\n# C=3\n";
  assert.deepEqual(peerOnlyKeys(mac, ["A", "B", "TOKEN", "TOKEN"]), ["TOKEN"]);
  assert.deepEqual(peerOnlyKeys(mac, ["A"]), []); // peer lacks keys: send
  assert.deepEqual(peerOnlyKeys(mac, ["A", "B"]), []); // values differ: send
});

test("parseKeys + KEYS_SED: the peer's script output, per repo and file", () => {
  const dir = mkdtempSync(join(tmpdir(), "keys-"));
  writeFileSync(
    join(dir, ".env"),
    "A=secret\nexport TOKEN=x\n#C=1\n\nbad line\n",
  );
  const out = execSync(
    `echo '# 0 .env'; cd ${dir} && ${KEYS_SED} .env; echo '# 1 x/.env.local'`,
    { encoding: "utf8" },
  );
  assert.ok(!out.includes("secret"));
  assert.deepEqual(parseKeys(out), [
    { ".env": ["A", "TOKEN"] },
    { "x/.env.local": [] },
  ]);
});

test("holdBack: a file with a peer-only key is kept, the rest are sent", () => {
  const dir = mkdtempSync(join(tmpdir(), "hold-"));
  writeFileSync(join(dir, ".env"), "A=1\n");
  writeFileSync(join(dir, ".env.local"), "A=1\n");
  const held = [];
  const send = holdBack(
    "o/r",
    dir,
    [".env", ".env.local", "hasura/config.yaml"],
    { ".env": ["A", "TOKEN"], ".env.local": ["A"] },
    held,
  );
  assert.deepEqual(send, [".env.local", "hasura/config.yaml"]);
  assert.deepEqual(held, ["o/r: .env has TOKEN — add them on the Mac"]);
});
