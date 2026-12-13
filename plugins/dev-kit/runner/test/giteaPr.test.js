import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const tmp = mkdtempSync(join(tmpdir(), "giteaPr-"));
process.env.KANBAN_RUNNER_CONFIG = join(tmp, "config.json");
writeFileSync(
  process.env.KANBAN_RUNNER_CONFIG,
  JSON.stringify({ gitea: { "g.example.net": "t0k" } }),
);
const { teaToken } = await import("../src/gitea.js");
const giteaPr = await import("../src/giteaPr.js");
const { asks } = await import("../src/rework.js");
const { carried } = await import("../src/pr.js");

const R = "g.example.net/codenew/horario";
const pr = (n, over = {}) => ({
  number: n,
  title: `PR ${n}`,
  body: "",
  html_url: `https://g.example.net/codenew/horario/pulls/${n}`,
  head: { ref: `todo/00${n}-x`, sha: `s${n}` },
  labels: [],
  created_at: "2026-12-13T10:00:00Z",
  ...over,
});

/** Answers `GET|POST … /api/v1/repos/codenew/horario<path>` from `routes`. */
function fakeGitea(routes) {
  const seen = [];
  globalThis.fetch = async (url, { method, headers, body }) => {
    const path = url.replace(/^.*\/repos\/codenew\/horario/, "");
    seen.push([method, path, body && JSON.parse(body)]);
    assert.equal(headers.Authorization, "token t0k");
    const hit = Object.entries(routes).find(([k]) =>
      `${method} ${path}`.startsWith(k),
    );
    const data = hit ? hit[1] : {};
    return {
      ok: true,
      status: 200,
      json: async () => data,
      text: async () => "",
    };
  };
  return seen;
}

test("the token falls back to the tea login on that host", () => {
  const yml = join(tmp, "config.yml");
  writeFileSync(
    yml,
    "logins:\n    - name: other\n      url: https://gitea.com\n      token: no\n    - name: g\n      url: https://g.example.net\n      token: abc123\n      default: true\n",
  );
  assert.equal(teaToken("g.example.net", [yml]), "abc123");
  assert.equal(teaToken("x.example.net", [yml]), null);
  assert.equal(teaToken("g.example.net", [join(tmp, "none.yml")]), null);
});

test("lists open and merged PRs in gh's shape, a WIP title as a draft", async () => {
  fakeGitea({
    "GET /pulls?state=open": [pr(1, { title: "WIP: Plan it" })],
    "GET /pulls?state=closed": [
      pr(2, { merged: true, merged_at: "2026-12-13T11:00:00Z" }),
      pr(3),
    ],
    "GET /pulls/1/files": [{ filename: "doc/todo/001-x-TODO.md" }],
    "GET /pulls/2/files": [{ filename: "doc/todo/002-x-DONE.md" }],
  });
  const { open, merged } = await giteaPr.listPrs(R);
  assert.equal(open[0].isDraft, true);
  assert.equal(open[0].headRefName, "todo/001-x");
  assert.deepEqual(
    merged.map((p) => p.number),
    [2],
  );
  assert.deepEqual([...carried(merged[0], "doc/todo").stems], ["002-x"]);
});

test("a draft is opened with a WIP title and readied back with one", async () => {
  const seen = fakeGitea({ "POST /pulls": pr(9), "PATCH /pulls/9": {} });
  const made = await giteaPr.createDraft(R, {
    base: "main",
    head: "todo/009-x",
    title: "Do (#9)",
    body: "b",
  });
  assert.deepEqual(made, {
    pr: 9,
    url: "https://g.example.net/codenew/horario/pulls/9",
  });
  await giteaPr.unready(R, { number: 9, title: "Do (#9)" });
  await giteaPr.unready(R, { number: 9, title: "WIP: Do (#9)" });
  assert.deepEqual(
    seen.map(([m, p, b]) => [m, p, b?.title]),
    [
      ["POST", "/pulls", "WIP: Do (#9)"],
      ["PATCH", "/pulls/9", "WIP: Do (#9)"],
    ],
  );
});

test("review feedback comes back as threads rework.js can read", async () => {
  fakeGitea({
    "GET /pulls?state=open": [
      pr(4),
      pr(5, { head: { ref: "feature/x", sha: "s5" } }),
    ],
    "GET /pulls/4/reviews/31/comments": [
      {
        id: 70,
        path: "a.js",
        position: 3,
        body: "rename",
        user: { login: "anna" },
        created_at: "2026-12-13T12:00:00Z",
        html_url: "c70",
      },
      {
        id: 71,
        path: "a.js",
        position: 3,
        body: "please",
        user: { login: "anna" },
        created_at: "2026-12-13T12:05:00Z",
        html_url: "c71",
      },
    ],
    "GET /pulls/4/reviews": [
      {
        id: 31,
        state: "REQUEST_CHANGES",
        body: "not yet",
        user: { login: "anna" },
        submitted_at: "2026-12-13T12:06:00Z",
        html_url: "r31",
        comments_count: 2,
      },
    ],
    "GET /pulls/4/files": [{ filename: "a.js" }],
    "GET /commits?sha=s4": [
      { commit: { committer: { date: "2026-12-13T11:00:00Z" } } },
    ],
  });
  const [p] = await giteaPr.prFeedback(R);
  assert.equal(p.number, 4);
  const ask = asks(p);
  assert.equal(ask.reviews[0].body, "not yet");
  assert.equal(ask.threads[0].id, "70");
  assert.equal(ask.threads[0].last.body, "please");
  assert.equal(ask.round, "2026-12-13T12:06:00Z");
});

test("waiting: a merged PR or a closed issue has landed", async () => {
  fakeGitea({
    "GET /issues/8": { state: "closed", pull_request: { merged: false } },
  });
  assert.equal(await giteaPr.landed(R, 8), false);
  fakeGitea({ "GET /issues/8": { state: "closed" } });
  assert.equal(await giteaPr.landed(R, 8), true);
});

test("tea commands name the repo from the PR's URL", () => {
  const url = "https://g.example.net/codenew/horario/pulls/7";
  assert.equal(giteaPr.teaRepo(url), "codenew/horario");
  assert.equal(giteaPr.onGitea(url), true);
  assert.equal(giteaPr.onGitea("https://github.com/a/b/pull/7"), false);
  assert.match(
    giteaPr.teaReady({ number: 7, url }),
    /tea pulls edit -r codenew\/horario 7/,
  );
});
