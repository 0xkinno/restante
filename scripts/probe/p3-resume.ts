// Resume watching the P3 payment after the post office restart broke the first watcher.
// The held TLC is found again by its recorded expiry (2026-12-18T12:01:46.722Z). Raw output: runs/probe-p3-*.json
import { rpcFor } from "../../apps/post/src/nodes.ts";
import { findTlcs } from "@restante/fiber";
import { writeRun, sleep } from "../lib.ts";
const post = rpcFor("post"), ifeoma = rpcFor("ifeoma");
const EXPIRY = Date.parse("2026-12-18T12:01:46.722Z");
const chs = (await post.listChannels()).channels as any[];
let hash: string | null = null;
for (const c of chs) for (const t of (c.pending_tlcs ?? [])) if (Math.abs(Number(BigInt(t.expiry)) - EXPIRY) < 1000) hash = t.payment_hash;
if (!hash) throw new Error("P3 TLC not found by expiry");
console.log("resumed watching", hash, "tlcs:", findTlcs(chs, hash as any).map((t) => `${t.status} expires ${new Date(t.expiryMs).toISOString()}`).join(", "));
const delta = 165 * 60_000;
for (;;) {
  try {
    const s = (await post.getInvoice(hash as any)).status;
    const p = await ifeoma.getPayment(hash as any);
    if (s !== "Received" || p.status === "Failed" || p.status === "Success") {
      const at = Date.now();
      const res = { hash, requestedDeltaMs: delta, measuredExpiry: EXPIRY, endedAt: at, postInvoice: s, payerStatus: p.status, payerError: p.failed_error,
        failBackBeforeExpiryMs: EXPIRY - at, predictedMarginMs: 161 * 60_000, note: "watcher resumed after the post-restart break run; the TLC survived the restart" };
      console.log(res); console.log("run", writeRun("probe-p3", res)); break;
    }
  } catch (e) { console.log("retry:", (e as Error).message); }
  await sleep(15_000);
}
