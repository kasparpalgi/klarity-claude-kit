/**
 * This machine's Claude login, asked on every tick instead of found out by a run (#57).
 *
 * A login ends on a fixed date, and only a person can renew it. The runner used to learn
 * that from a session that died on it, every 30 minutes: windows, logged out since 26/11,
 * claimed tektok-app's 601 722 times in 16 days and held its card from every working
 * runner, while the one phone note was long gone. `claude auth status` says it in 0.1 s and
 * spends nothing. So a logged-out runner claims nothing, starts again on the first tick
 * after the `/login`, and the phone hears it days ahead, then every morning.
 */

import { execFile } from "node:child_process";
import { tmpdir, userInfo } from "node:os";
import { promisify } from "node:util";
import { headroom } from "./headroom.js";
import { notify } from "./notify.js";
import * as state from "./state.js";
import { LOGIN_RECHECK_MS } from "./usage.js";

const run = promisify(execFile);
const DAY_MS = 24 * 3600_000;
// The CLI's date is the latest one: the login may end up to three days before it.
const WARN_MS = 6 * DAY_MS;

/** `{ loggedIn, endsAt }` from `claude auth status`; null when the CLI does not say. */
export async function readLogin(exec = run) {
  let out;
  try {
    out = (
      await exec("claude", ["auth", "status"], {
        cwd: tmpdir(),
        timeout: 15_000,
      })
    ).stdout;
  } catch (err) {
    out = err.stdout; // logged out may also be its exit code
  }
  try {
    const s = JSON.parse(out);
    if (typeof s.loggedIn !== "boolean") return null;
    return {
      loggedIn: s.loggedIn,
      endsAt: Date.parse(s.loginExpiresAt) || null,
    };
  } catch {
    return null;
  }
}

/** Names the account: a /login in another shell or user never reaches the runner (#29). */
export const lostWhy = (me) =>
  `Claude login expired on ${me ?? "this machine"} as ${userInfo().username}, run /login there`;

/** True once a day per `what`, the first time at once and then from 9 in the morning. */
const daily = (what, now) =>
  state.once(`${what}#${new Date(now - 9 * 3600_000).toDateString()}`);

/** The phone note for a lost login, whoever found out: this check or a run that died on it. */
export async function pingLost(me, { now = Date.now(), send = notify } = {}) {
  if (daily("login-lost", now))
    await send(
      "Runner 🔑 logged out",
      `${lostWhy(me)}.\n\nUntil then this machine takes no task. It starts again by itself within a minute of the login.`,
    );
}

/**
 * Keep the cooldown in step with the login. `/usage` answers only a working login, so it is
 * the second witness before a machine is stopped: a wrong `false` must not park one.
 */
export async function checkLogin(
  me,
  {
    log,
    stamp,
    now = Date.now(),
    read = readLogin,
    room = headroom,
    send = notify,
  },
) {
  const login = await read();
  if (!login) return; // an older CLI: a run finds out, as before
  const why = lostWhy(me);
  const waiting = state.cooldownUntil() && state.cooldownWhy() === why;
  if (!login.loggedIn) {
    if (!waiting) {
      if (await room()) return;
      state.setCooldown(now + LOGIN_RECHECK_MS, why);
    }
    return pingLost(me, { now, send });
  }
  if (waiting) {
    state.setCooldown(0, why);
    log("🔑 logged in again, taking tasks");
  }
  if (!login.endsAt || login.endsAt - now > WARN_MS) return;
  if (daily("login-ends", now))
    await send(
      "Runner 🔑 login ends soon",
      `The Claude login on ${me ?? "this machine"} as ${userInfo().username} ends by ${stamp(login.endsAt)}, maybe three days sooner. Run \`claude\` then /login there before that, or its cards stop.`,
    );
}

/** One line for `--check`. */
export const loginLine = (login, stamp) =>
  `login: ${!login ? "unknown (no `claude auth status`)" : !login.loggedIn ? "LOGGED OUT — run `claude` then /login here" : login.endsAt ? `ends by ${stamp(login.endsAt)}` : "ok"}`;
