/**
 * A hosted board's card comments and its Gitea issue's comments, kept as one thread (#50).
 *
 * On GitHub the board posts and deletes issue comments itself and a webhook brings the
 * issue's own back; neither reaches a tailnet Gitea, so the runner polls both sides.
 * A poll sees what is there, not what went, so each pair is linked twice: the card
 * comment holds the Gitea id, and the Gitea comment ends in an invisible
 * `<!-- kanban:<card comment id> -->`. A linked comment missing on one side was deleted
 * there and goes on the other; without the mark, a Gitea comment whose card copy was
 * deleted would look new and come back.
 */

import { runnerApi } from "./kanban.js";

const MARK = /\s*<!-- kanban:([0-9a-f-]{36}) -->\s*$/;

/** The card comment a Gitea comment is the twin of, from its mark. */
export const markOf = (body) => MARK.exec(body ?? "")?.[1] ?? null;
const bare = (body) => (body ?? "").replace(MARK, "").trim();
const marked = (body, id) => `${bare(body)}\n\n<!-- kanban:${id} -->`;

/**
 * Steps that make the card's comments (`id, content, github_comment_id`; the Kanban
 * leaves out its own notes) and the issue's (`id, body, user`) one thread.
 */
export function commentPlan(card, issue) {
  const steps = [];
  const onCard = new Set(card.map((c) => c.id));
  const onIssue = new Set(issue.map((i) => i.id));
  const linked = new Map();
  const free = [];
  for (const c of card) {
    if (!c.github_comment_id) free.push(c);
    else if (onIssue.has(c.github_comment_id))
      linked.set(c.github_comment_id, c);
    else steps.push({ dropCard: c.id });
  }
  const take = (pick) => {
    const i = free.findIndex(pick);
    return i < 0 ? null : free.splice(i, 1)[0];
  };
  for (const i of issue) {
    const mark = markOf(i.body);
    const mine = linked.get(i.id);
    if (mine) {
      if (mark !== mine.id)
        steps.push({ mark: i.id, body: marked(i.body, mine.id) });
    } else if (mark) {
      const c = take((c) => c.id === mark);
      if (c) steps.push({ link: c.id, to: i.id });
      else if (!onCard.has(mark)) steps.push({ dropIssue: i.id });
    } else {
      // The runner's Results go on both sides by themselves: link, do not copy.
      const twin = take((c) => bare(c.content) === bare(i.body));
      if (twin)
        steps.push(
          { link: twin.id, to: i.id },
          { mark: i.id, body: marked(i.body, twin.id) },
        );
      else steps.push({ copy: i });
    }
  }
  for (const c of free) steps.push({ post: c });
  return steps;
}

/** Run one card's steps; `issueApi(path, opts)` is Gitea's API under the repo. */
export async function syncComments(kanban, issueApi, { card, userId }) {
  const n = card.github_issue_number;
  const issue = await issueApi(`/issues/${n}/comments`);
  const link = (id, to) =>
    runnerApi(kanban, "updateComment", { id, github_comment_id: to });
  const edit = (id, body) =>
    issueApi(`/issues/comments/${id}`, { method: "PATCH", body: { body } });
  const lines = [];
  for (const s of commentPlan(card.comments ?? [], issue)) {
    if (s.dropCard)
      await runnerApi(kanban, "deleteComment", { id: s.dropCard });
    else if (s.dropIssue)
      await issueApi(`/issues/comments/${s.dropIssue}`, { method: "DELETE" });
    else if (s.mark) await edit(s.mark, s.body);
    else if (s.link) await link(s.link, s.to);
    else if (s.copy) {
      const { id } = await runnerApi(kanban, "createComment", {
        todoId: card.id,
        userId,
        content: `**[${s.copy.user?.login ?? "someone"} on Gitea]:**\n\n${bare(s.copy.body)}`,
        github_comment_id: s.copy.id,
      });
      await edit(s.copy.id, marked(s.copy.body, id));
    } else {
      const made = await issueApi(`/issues/${n}/comments`, {
        method: "POST",
        body: { body: marked(s.post.content, s.post.id) },
      });
      await link(s.post.id, made.id);
    }
    lines.push(`#${n} comment: ${Object.keys(s)[0]}`);
  }
  return lines;
}
