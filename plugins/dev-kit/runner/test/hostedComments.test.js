import { test } from "node:test";
import assert from "node:assert/strict";
import { commentPlan, markOf } from "../src/hostedComments.js";

const A = "aaaaaaaa-0000-4000-8000-000000000001";
const B = "bbbbbbbb-0000-4000-8000-000000000002";
const mark = (id) => `\n\n<!-- kanban:${id} -->`;
const card = (id, content, github_comment_id = null) => ({
  id,
  content,
  github_comment_id,
});
const issue = (id, body, login = "kaspar") => ({ id, body, user: { login } });

test("reads the card comment a Gitea comment carries", () => {
  assert.equal(markOf(`hi${mark(A)}`), A);
  assert.equal(markOf("hi"), null);
});

test("a new card comment is posted; a new Gitea comment is copied", () => {
  const i = issue(9, "From Gitea");
  assert.deepEqual(commentPlan([card(A, "Hello")], [i]), [
    { copy: i },
    { post: card(A, "Hello") },
  ]);
});

test("a linked pair with its mark needs nothing", () => {
  assert.deepEqual(
    commentPlan([card(A, "Hello", 9)], [issue(9, `Hello${mark(A)}`)]),
    [],
  );
});

test("the runner's Results on both sides are linked, not copied", () => {
  assert.deepEqual(
    commentPlan([card(A, "## Results\n\nok")], [issue(9, "## Results\n\nok")]),
    [
      { link: A, to: 9 },
      { mark: 9, body: `## Results\n\nok${mark(A)}` },
    ],
  );
});

test("a post whose link was lost is linked from its mark", () => {
  assert.deepEqual(
    commentPlan([card(A, "Hello")], [issue(9, `Hello${mark(A)}`)]),
    [{ link: A, to: 9 }],
  );
});

test("a deletion on either side deletes the other copy", () => {
  // Deleted on Gitea: the card still links 9.
  assert.deepEqual(commentPlan([card(A, "x", 9)], []), [{ dropCard: A }]);
  // Deleted on the card: Gitea still carries its mark.
  assert.deepEqual(commentPlan([], [issue(9, `x${mark(A)}`)]), [
    { dropIssue: 9 },
  ]);
});

test("a copied Gitea comment that lost its mark gets it again", () => {
  assert.deepEqual(
    commentPlan([card(B, "**[k on Gitea]:**\n\nx", 9)], [issue(9, "x")]),
    [{ mark: 9, body: `x${mark(B)}` }],
  );
});

test("syncComments posts, copies and links through both APIs", async () => {
  const { KANBAN, fakeApi } = await import("./fakeApi.js");
  const { syncComments } = await import("../src/hostedComments.js");
  const seen = fakeApi({
    updateComment: ({ id }) => ({ id }),
    createComment: () => ({ id: B }),
  });
  const gitea = [];
  const issueApi = async (path, opts = {}) => {
    gitea.push([opts.method ?? "GET", path, opts.body?.body]);
    if (!opts.method) return [issue(9, "Seen on Gitea", "anna")];
    return { id: 10 };
  };
  const c = { id: "c1", github_issue_number: 4, comments: [card(A, "Hi")] };
  const lines = await syncComments(KANBAN, issueApi, { card: c, userId: "u" });
  assert.deepEqual(lines, ["#4 comment: copy", "#4 comment: post"]);
  assert.deepEqual(seen, [
    [
      "createComment",
      {
        todoId: "c1",
        userId: "u",
        content: "**[anna on Gitea]:**\n\nSeen on Gitea",
        github_comment_id: 9,
      },
    ],
    ["updateComment", { id: A, github_comment_id: 10 }],
  ]);
  assert.deepEqual(gitea, [
    ["GET", "/issues/4/comments", undefined],
    ["PATCH", "/issues/comments/9", `Seen on Gitea${mark(B)}`],
    ["POST", "/issues/4/comments", `Hi${mark(A)}`],
  ]);
});
