/**
 * Runner state that must outlive a tick, kept outside every repo so it can
 * never dirty a working tree: which repos are blocked (so we notify on the
 * edge, not every 20s) and how often a task number has been attempted.
 */

import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";

const FILE =
  process.env.KANBAN_RUNNER_STATE ??
  join(homedir(), ".kanban-runner", "state.json");

const EMPTY = {
  blocked: {},
  tries: {},
  handed: {},
  cloud: {},
  cooldownUntil: 0,
  lastRepo: null,
  boarded: [],
  peersDown: {},
};

function read() {
  try {
    return { ...EMPTY, ...JSON.parse(readFileSync(FILE, "utf8")) };
  } catch {
    return structuredClone(EMPTY);
  }
}

function write(s) {
  mkdirSync(dirname(FILE), { recursive: true });
  writeFileSync(FILE, JSON.stringify(s, null, 2));
}

/** True only when the reason is new — the caller notifies on that edge alone. */
export function setBlocked(repo, reason) {
  const s = read();
  if (s.blocked[repo] === reason) return false;
  s.blocked[repo] = reason;
  write(s);
  return true;
}

/** True when the repo had been blocked, so recovery is worth one notification. */
export function clearBlocked(repo) {
  const s = read();
  if (!s.blocked[repo]) return false;
  delete s.blocked[repo];
  write(s);
  return true;
}

const key = (repo, stem) => `${repo}#${stem}`;

/**
 * Attempts are keyed by the task file's mtime: editing the file is the human
 * saying "try again", and resets the count without any extra command.
 */
export function tries(repo, stem, mtime) {
  const e = read().tries[key(repo, stem)];
  return e && e.mtime === mtime ? e.count : 0;
}

export function addTry(repo, stem, mtime, count = 1) {
  const s = read();
  const prev = tries(repo, stem, mtime);
  // A human edit (new mtime) starts over, so the old ending goes with the count.
  const last = prev ? s.tries[key(repo, stem)].last : undefined;
  s.tries[key(repo, stem)] = { count: prev + count, mtime, last };
  write(s);
  return prev + count;
}

/**
 * Record the task file as our own run left it. Without this a run that edits
 * the file (most of them do) moves its mtime and resets its own attempt count
 * every tick — an infinite loop wearing the counter's clothes.
 */
export function seen(repo, stem, mtime) {
  const s = read();
  const e = s.tries[key(repo, stem)];
  if (!e) return;
  e.mtime = mtime;
  write(s);
}

/**
 * How this attempt ended — `{ why, stash?, log? }` — for the next one's prompt
 * (retry.js). It lives on the tries entry, so a human edit and a prune drop it too.
 */
export function setLast(repo, stem, last) {
  const s = read();
  const e = s.tries[key(repo, stem)];
  if (!e) return;
  e.last = last;
  write(s);
}

export function lastEnding(repo, stem, mtime) {
  const e = read().tries[key(repo, stem)];
  return e && e.mtime === mtime ? (e.last ?? null) : null;
}

/** Forget stems that are no longer pending, so a reused NNN starts fresh. */
export function pruneTries(repo, pendingStems) {
  const s = read();
  let changed = false;
  for (const k of Object.keys(s.tries)) {
    if (!k.startsWith(`${repo}#`)) continue;
    if (pendingStems.includes(k.slice(repo.length + 1))) continue;
    delete s.tries[k];
    changed = true;
  }
  if (changed) write(s);
}

/**
 * The pull request a task's session ended on. A review or a gate fix works on another
 * PR's branch, so nothing in that PR names the task; this does, until the task retires.
 */
export function handOff(repo, stem, pr) {
  const s = read();
  s.handed[key(repo, stem)] = Number(pr);
  write(s);
}

export const handedTo = (repo, stem) => read().handed[key(repo, stem)] ?? null;

/** A task sent to a cloud session (#86): `{ url, mtime, at, tier, attempt, pr? }`. */
export function sendCloud(repo, stem, sent) {
  const s = read();
  s.cloud[key(repo, stem)] = sent;
  write(s);
}

export const cloudOf = (repo, stem) => read().cloud[key(repo, stem)] ?? null;

/** Forget hand-offs and cloud sessions of tasks that are no longer pending at all. */
export function pruneHanded(repo, pendingStems) {
  const s = read();
  let changed = false;
  for (const map of [s.handed, s.cloud])
    for (const k of Object.keys(map))
      if (
        k.startsWith(`${repo}#`) &&
        !pendingStems.includes(k.slice(repo.length + 1))
      ) {
        delete map[k];
        changed = true;
      }
  if (changed) write(s);
}

/** Store which repo ran last so the next tick can start after it (round-robin). */
export function setLastRepo(repo) {
  const s = read();
  s.lastRepo = repo;
  write(s);
}

export function getLastRepo() {
  return read().lastRepo ?? null;
}

/**
 * Set account-wide once the CLI itself says the usage wall was hit at the
 * cheapest tier — every repo waits it out rather than burning attempts. `why` is
 * what the wait is for: an expired login said "usage limit" on every later line, so
 * karel2 waited for a reset that was a `/login` away (klarity-claude-kit#28).
 */
export function setCooldown(untilMs, why = "usage limit") {
  const s = read();
  // The same wait again within the hour: a lost login retried every 30 minutes
  // pinged the phone 23 times overnight (#42). The caller notifies on new waits only.
  const repeat =
    s.cooldownWhy === why && (s.cooldownUntil || 0) > Date.now() - 3600_000;
  s.cooldownUntil = untilMs;
  s.cooldownWhy = why;
  write(s);
  return !repeat;
}

export const cooldownWhy = () => read().cooldownWhy ?? "usage limit";

/** 0 once passed, so callers never need to compare timestamps themselves. */
export function cooldownUntil() {
  const until = read().cooldownUntil || 0;
  return until > Date.now() ? until : 0;
}

/**
 * Repos a live board pointed at on the last sweep. A deleted board leaves no row
 * behind, so this is the only way to tell "its board was deleted" from "added by
 * hand, never had one" (#65).
 */
export const boarded = () => read().boarded ?? [];

export function setBoarded(repos) {
  const s = read();
  s.boarded = repos;
  write(s);
}

export const snapshot = () => read();

/** Was `key` already sent with `once`? */
export const noted = (key) => (read().noted ?? []).includes(key);

/** True the first time ever for `key`: a phone note sent once, across restarts (#40). */
export function once(key) {
  const s = read();
  const noted = s.noted ?? [];
  if (noted.includes(key)) return false;
  s.noted = [...noted, key].slice(-500);
  write(s);
  return true;
}

/**
 * One sweep's answer from a peer → `{ fails, since }`: failed sweeps in a row and when
 * the first was. An answer returns the outage it ends, or null when there was none.
 * Kept here because every runner update restarts us, and a restart is no new outage (#45).
 */
export function peerSweep(host, ok, now = Date.now()) {
  const s = read();
  const was = s.peersDown[host] ?? null;
  if (ok && !was) return null;
  const outage = ok
    ? was
    : { fails: (was?.fails ?? 0) + 1, since: was?.since ?? now };
  if (ok) delete s.peersDown[host];
  else s.peersDown[host] = outage;
  write(s);
  return outage;
}
