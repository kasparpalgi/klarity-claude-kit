import assert from "node:assert/strict";
import { afterEach, beforeEach, mock, test } from "node:test";
import { startLive } from "../src/live.js";

/** Stands in for Node's WebSocket; the last one opened is `Socket.last`. */
class Socket {
  static all = [];
  static get last() {
    return Socket.all.at(-1);
  }
  sent = [];
  closed = false;
  constructor(url, init) {
    Object.assign(this, { url, init });
    Socket.all.push(this);
  }
  send(text) {
    this.sent.push(text);
  }
  close() {
    this.closed = true;
  }
}

const kanban = { appUrl: "https://www.todzz.eu", apiToken: "secret" };
const start = (over = {}) => {
  const lines = [];
  const log = (line) => lines.push(line);
  const live = startLive({ kanban: () => kanban, log, Socket, ...over });
  return { live, lines };
};

/** True when `promise` settles without any timer moving. */
const settled = async (promise) => {
  let done = false;
  promise.then(() => (done = true));
  for (let i = 0; i < 5; i++) await Promise.resolve();
  return done;
};

beforeEach(() => {
  Socket.all = [];
  mock.timers.enable({ apis: ["setTimeout", "setInterval"] });
});
afterEach(() => mock.timers.reset());

test("connects to the Kanban with the runner's token", () => {
  start();
  assert.equal(Socket.last.url, "wss://www.todzz.eu/api/runner/live");
  assert.equal(Socket.last.init.headers.authorization, "Bearer secret");
});

test("a queued repo ends the sleep, and is handed out once", async () => {
  const { live } = start();
  const sleeping = live.sleep(20_000);
  assert.equal(await settled(sleeping), false);
  Socket.last.onmessage({ data: "runners O/App" });
  assert.equal(await settled(sleeping), true);
  assert.equal(live.next(["o/other", "o/app"]), "o/app");
  assert.equal(live.next(["o/other", "o/app"]), null);
});

test("queued while a task ran: the next sleep is skipped, the one after is not", async () => {
  const { live } = start();
  Socket.last.onmessage({ data: "runners o/unwatched" });
  assert.equal(await settled(live.sleep(20_000)), true);
  // Nobody asked `next` for it (a cooldown tick returns early): it must not spin the loop.
  assert.equal(await settled(live.sleep(20_000)), false);
  assert.equal(live.next(["o/app"]), null);
});

test("with no message the sleep is the poll; a pong wakes nobody", async () => {
  const { live } = start();
  const sleeping = live.sleep(20_000);
  Socket.last.onmessage({ data: "pong" });
  assert.equal(await settled(sleeping), false);
  mock.timers.tick(20_000);
  assert.equal(await settled(sleeping), true);
});

test("a dropped socket reconnects, once per drop, and says so once per outage", () => {
  const { lines } = start();
  for (let i = 1; i <= 5; i++) {
    Socket.last.onerror();
    Socket.last.onclose();
    mock.timers.tick(60_000);
    assert.equal(Socket.all.length, i + 1);
  }
  assert.deepEqual(lines, ["live: no connection, polling only"]);
});

test("a socket that answers no ping is replaced", () => {
  start();
  const first = Socket.last;
  first.onopen();
  mock.timers.tick(50_000);
  assert.deepEqual(first.sent, ["ping"]);
  first.onmessage({ data: "pong" });
  mock.timers.tick(50_000);
  assert.equal(first.closed, false);
  mock.timers.tick(50_000);
  assert.equal(first.closed, true);
  mock.timers.tick(5_000);
  assert.equal(Socket.all.length, 2);
});

test("no token, a bad appUrl or an old Node: polling only, and no crash", async () => {
  start({ kanban: () => ({ ...kanban, apiToken: null }) });
  assert.equal(Socket.all.length, 0);
  const bad = class {
    constructor() {
      throw new SyntaxError("bad url");
    }
  };
  start({ Socket: bad });
  const { live, lines } = start({ Socket: null });
  assert.match(lines[0], /Node 22/);
  const sleeping = live.sleep(20_000);
  mock.timers.tick(20_000);
  assert.equal(await settled(sleeping), true);
});
