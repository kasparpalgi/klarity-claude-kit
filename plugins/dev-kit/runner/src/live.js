/**
 * Start a queued card at once instead of on the next poll (svelte-todo-kanban#282).
 *
 * The daemon holds one WebSocket to the Kanban (`GET /api/runner/live`, the runner's bearer
 * token), and the Kanban sends `runners <repo>` the moment it has pushed a card's `-TODO.md`
 * there. The poll stays as the safety net: with no socket (Node older than 22, no apiToken,
 * the Kanban down) the runner only waits its `pollSeconds`, as before.
 */

const PING_MS = 50_000;
const MAX_BACKOFF_MS = 5 * 60_000;

/** `kanban()` is read at every connect, so an edited config.json needs no restart. */
export function startLive({ kanban, log, Socket = globalThis.WebSocket }) {
  const queued = new Set();
  let rung = false;
  let wake = () => {};
  let failures = 0;

  function connect() {
    const { appUrl, apiToken } = kanban();
    if (!apiToken) return retry();
    let ws;
    try {
      ws = new Socket(`${appUrl.replace(/^http/, "ws")}/api/runner/live`, {
        headers: { authorization: `Bearer ${apiToken}` },
      });
    } catch {
      return retry(); // a malformed appUrl
    }
    let alive = true;
    let ping;
    let over = false;
    // Not only on `close`: a connection that died silently may never report one.
    const end = () => {
      if (over) return;
      over = true;
      clearInterval(ping);
      ws.close();
      retry();
    };
    ws.onopen = () => {
      log("live: connected, a queued card starts at once");
      failures = 0;
      ping = setInterval(() => {
        if (!alive) return end();
        alive = false;
        ws.send("ping");
      }, PING_MS);
    };
    ws.onmessage = ({ data }) => {
      alive = true;
      const repo = /^runners (\S+)$/.exec(data)?.[1];
      if (!repo) return;
      queued.add(repo.toLowerCase());
      rung = true;
      wake();
    };
    ws.onerror = end;
    ws.onclose = end;
  }

  function retry() {
    // Once per outage; a deploy of the Kanban drops every socket for a second or two.
    if (++failures === 3) log("live: no connection, polling only");
    setTimeout(connect, Math.min(MAX_BACKOFF_MS, 1000 * 2 ** failures));
  }

  if (Socket) connect();
  else log("live: OFF — needs Node 22 or newer, polling only");

  return {
    /** Wait `ms`, or less: until a repo is queued, or not at all if one was since last time. */
    async sleep(ms) {
      if (!rung)
        await new Promise((resolve) => {
          const timer = setTimeout(resolve, ms);
          wake = () => {
            clearTimeout(timer);
            resolve();
          };
        });
      rung = false;
    },
    /** The next queued repo among `names`, each handed out once; null when none is left. */
    next(names) {
      for (const repo of queued) {
        queued.delete(repo);
        const name = names.find((n) => n.toLowerCase() === repo);
        if (name) return name;
      }
      return null;
    },
  };
}
