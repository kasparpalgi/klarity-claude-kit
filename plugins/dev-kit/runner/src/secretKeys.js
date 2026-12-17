/**
 * Key names — never values — of a `.env*`, so the secrets sync can tell "the Mac's copy
 * is newer" from "a peer added a key". A task on karel appended `CLOUDFLARE_API_TOKEN`
 * to its `.env`; the next sweep sent the Mac's copy over it and the token was gone (#51).
 */

import { readFileSync } from "node:fs";
import { join } from "node:path";

export const isEnv = (f) => /(^|\/)\.env[^/]*$/.test(f);

/** `KEY=…` and `export KEY=…` lines; the same rule as {@link KEYS_SED} on the peer. */
export const keysOf = (text) =>
  text
    .split("\n")
    .map((l) => /^(?:export +)?([A-Za-z_]\w*)=/.exec(l)?.[1])
    .filter(Boolean);

/** Prints a file's key names, one per line, for a remote shell. */
export const KEYS_SED = `sed -nE 's/^(export +)?([A-Za-z_][A-Za-z0-9_]*)=.*/\\2/p'`;

/** The peer's names that the local text does not define. */
export function peerOnlyKeys(localText, remoteNames) {
  const mine = new Set(keysOf(localText));
  return [...new Set(remoteNames)].filter((n) => !mine.has(n));
}

/** `# <i> <file>` headers, each followed by that file's key names → `[{file: [names]}]` by repo index. */
export function parseKeys(text) {
  const out = [];
  let cur = null;
  for (const line of text.split("\n")) {
    const h = /^# (\d+) (.+)$/.exec(line);
    if (h) cur = (out[h[1]] ??= {})[h[2]] = [];
    else if (cur && /^[A-Za-z_]\w*$/.test(line)) cur.push(line);
  }
  return out;
}

/** The files safe to send; each one that would drop a peer's key goes to `held` instead. */
export function holdBack(repo, dir, files, names, held) {
  return files.filter((f) => {
    const extra = names[f]
      ? peerOnlyKeys(readFileSync(join(dir, f), "utf8"), names[f])
      : [];
    if (extra.length)
      held.push(`${repo}: ${f} has ${extra.join(", ")} — add them on the Mac`);
    return !extra.length;
  });
}
