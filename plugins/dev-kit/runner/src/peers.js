/**
 * Says when a peer runner drops off the network and when it is back. A card addressed
 * to a machine that is off waits without a word, and the outage was only in the Mac's
 * own log (#44, #45).
 */

import { notify } from "./notify.js";
import { peerSweep } from "./state.js";

/** Failed sweeps in a row before the phone hears: most outages heal within one. */
const GRACE = 2;

const hhmm = (ms) =>
  new Date(ms).toLocaleTimeString("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
  });

/** `out` is syncSecrets' `{host: {error}}`: logs each edge, pings past the grace. */
export async function reportPeers(out, log) {
  for (const [host, { error }] of Object.entries(out)) {
    const outage = peerSweep(host, !error);
    if (!outage) continue;
    const { fails, since } = outage;
    if (error) {
      if (fails === 1) log(`🔑 ${host} unreachable: ${error}`);
      if (fails === GRACE)
        await notify(
          `Runner ⛔ ${host} unreachable since ${hhmm(since)}`,
          `Cards addressed to ${host} wait until it is back.\n\n${error}`,
        );
      continue;
    }
    log(`🔑 ${host} reachable again`);
    if (fails >= GRACE)
      await notify(
        `Runner ▶ ${host} reachable again`,
        `It was unreachable since ${hhmm(since)}.`,
      );
  }
}
