/**
 * A hosted board's task files follow its cards out of the queue (#50), as the Kanban's
 * `unqueue` and `delete-task-file` do for a GitHub board. A poll sees where cards are,
 * not that they moved: a card outside the agent list still naming a `-TODO.md` was
 * dragged out, and a file whose card the Kanban no longer has was deleted with it.
 */

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { issueOf } from "./issue.js";
import { cardIdOf, runnerApi } from "./kanban.js";
import { git } from "./repo.js";

/**
 * Commit what is staged and push it, replaying once onto origin; else undo it. Null
 * once pushed, else why not: git's own first line, such as a protected branch.
 */
export async function commitPush(repoPath, message) {
  let why = null;
  const ok = (args) =>
    git(args, repoPath).then(
      () => true,
      (err) => {
        why ??= String(err.stderr || err.message)
          .trim()
          .split("\n")
          .find((l) => /\S/.test(l));
        return false;
      },
    );
  await git(["commit", "-q", "--no-verify", "-m", message], repoPath);
  if (
    (await ok(["push", "origin", "HEAD"])) ||
    ((await ok(["pull", "--rebase"])) && (await ok(["push", "origin", "HEAD"])))
  )
    return null;
  await ok(["rebase", "--abort"]);
  await git(["reset", "--keep", "HEAD~1"], repoPath);
  return why ?? "push refused";
}

/** The queued file of a card outside the agent list, and its draft's name. */
export function unqueuePlan(card, names, dir) {
  const name = card.task_file_path?.split("/").pop();
  if (!name || !/-TODO\.md$/i.test(name) || !names.includes(name)) return null;
  return {
    from: `${dir}/${name}`,
    to: `${dir}/${name.replace(/-TODO\.md$/i, ".md")}`,
  };
}

/** Back to its draft; a runner's claim goes too unless a person pinned the machine. */
export async function unqueue(kanban, { repoPath, dir, names }, card) {
  const step = unqueuePlan(card, names, dir);
  if (!step) return null;
  const pinned = /^> Machine:/m.test(
    readFileSync(join(repoPath, step.from), "utf8"),
  );
  await git(["mv", step.from, step.to], repoPath);
  const ref = card.github_issue_number ? ` (#${card.github_issue_number})` : "";
  const refused = await commitPush(
    repoPath,
    `docs(todo): ${step.to} back to draft${ref}`,
  );
  if (refused)
    return `${step.from}: push refused (${refused}) — next tick tries again`;
  await runnerApi(kanban, "updateCard", {
    id: card.id,
    set: { task_file_path: step.to },
  });
  if (!pinned && card.agent_machine)
    await runnerApi(kanban, "releaseCard", {
      id: card.id,
      machine: card.agent_machine,
    });
  return `${step.to} back to draft — the card left the agent list`;
}

/**
 * Unfinished task files (draft, `-TODO.md`, `.log`) by stem, with their card. A stem
 * with a `-DONE` or `-BLOCKED` is history and stays, as on GitHub.
 */
export function unfinished(names, read) {
  const out = new Map();
  for (const n of names) {
    const m = /^(\d+-.+?)(-TODO)?\.md$/i.exec(n);
    if (!m || /-(DONE|BLOCKED)\.md$/i.test(n)) continue;
    const stem = m[1];
    if (
      names.includes(`${stem}-DONE.md`) ||
      names.includes(`${stem}-BLOCKED.md`)
    )
      continue;
    const text = read(n);
    const card = cardIdOf(text);
    if (!card) continue;
    const files = [`${stem}.md`, `${stem}-TODO.md`, `${stem}.log`];
    out.set(stem, {
      card,
      text,
      files: files.filter((f) => names.includes(f)),
    });
  }
  return out;
}

/** Files whose card is deleted go, and so does its issue. `onBoard`: open card ids. */
export async function dropDeleted(
  kanban,
  issueApi,
  { repoPath, dir, names, onBoard },
) {
  const read = (n) => readFileSync(join(repoPath, dir, n), "utf8");
  const stray = [...unfinished(names, read).values()].filter(
    (f) => !onBoard.has(f.card),
  );
  if (!stray.length) return [];
  const ids = [...new Set(stray.map((f) => f.card))];
  const alive = new Set(
    (await runnerApi(kanban, "cards", { ids })).map((c) => c.id),
  );
  const lines = [];
  for (const { card, text, files } of stray) {
    if (alive.has(card)) continue;
    const issue = issueOf(text);
    await git(["rm", "-q", "--", ...files.map((f) => `${dir}/${f}`)], repoPath);
    const ref = issue ? ` (#${issue})` : "";
    const refused = await commitPush(
      repoPath,
      `docs(todo): delete ${files.join(", ")} with its card${ref}`,
    );
    if (refused) {
      lines.push(
        `${files[0]}: push refused (${refused}) — next tick tries again`,
      );
      continue;
    }
    lines.push(`deleted ${files.join(", ")} with its card`);
    if (issue)
      await issueApi(`/issues/${issue}`, {
        method: "PATCH",
        body: { state: "closed" },
      }).then(
        () => lines.push(`issue #${issue} closed with its card`),
        (err) => lines.push(`issue #${issue}: ${err.message}`),
      );
  }
  return lines;
}
