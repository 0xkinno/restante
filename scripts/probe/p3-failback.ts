// P3: does the post office fail a held leg back by itself near expiry - 161 min? Runs for hours; direct RPC,
// outside the API so the clerk does not cancel it first. Raw output: runs/probe-p3-*.json
import { rpcFor } from "../../apps/post/src/nodes.ts";
import { ckbToShannons, newSecret, paymentHash, heldExpiry } from "@restante/fiber";
import { writeRun, sleep } from "../lib.ts";
const post = rpcFor("post"), ifeoma = rpcFor("ifeoma");
const secret = newSecret(); const hash = paymentHash(secret);
const delta = 165 * 60_000;
const inv = await post.newHoldInvoice({ amount: ckbToShannons("1"), hash, currency: "Fibt", expirySec: 600, finalExpiryDeltaMs: delta, description: "P3 fail-back probe" });
const sentAt = Date.now();
await ifeoma.sendPayment({ invoice: inv.invoice_address, finalTlcExpiryDeltaMs: delta, tlcExpiryLimitMs: delta + 4.5 * 3600e3 });
let expiry: number | null = null;
for (let i = 0; i < 60 && !expiry; i++) { await sleep(1000); expiry = heldExpiry((await post.listChannels()).channels, hash); }
console.log("held; expiry", expiry && new Date(expiry).toISOString(), "predicted fail-back", expiry && new Date(expiry - 161 * 60_000).toISOString());
const log: unknown[] = [];
for (;;) {
  const s = (await post.getInvoice(hash)).status;
  const p = await ifeoma.getPayment(hash);
  if (s !== "Received" || p.status === "Failed" || p.status === "Success") {
    const at = Date.now();
    const res = { hash, sentAt, requestedDeltaMs: delta, measuredExpiry: expiry, expiryMinusSentMs: expiry ? expiry - sentAt : null,
      endedAt: at, postInvoice: s, payerStatus: p.status, payerError: p.failed_error,
      failBackBeforeExpiryMs: expiry ? expiry - at : null, predictedMarginMs: 161 * 60_000 };
    console.log(res); writeRun("probe-p3", res); break;
  }
  await sleep(15_000);
}
