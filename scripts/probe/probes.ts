// Probes P1, P2, P4, P5, P6, P7 against live testnet nodes (P3 has its own long-running script).
// Raw output: runs/probe-*.json. Uses guest2 as the phone so the demo phone (mama) is untouched.
import { rpcFor, startNode, stopNode, waitRpc } from "../../apps/post/src/nodes.ts";
import { ckbToShannons, newSecret, paymentHash, type Hex } from "@restante/fiber";
import { api, newPhone, power, waitState, openWhenArrived, writeRun, sleep } from "../lib.ts";

const PHONE = "guest2";
const out: Record<string, unknown> = { startedAt: new Date().toISOString(), phoneNode: PHONE };
const ifeoma = rpcFor("ifeoma"), post = rpcFor("post"), phoneRpc = () => rpcFor(PHONE);
const phone = await newPhone(PHONE);
if (phone.node !== PHONE) throw new Error(`expected ${PHONE}, got ${phone.node}`);

// ---- P1: plain send to a phone whose process is stopped ----
await power(phone.id, true);
const plain = await phoneRpc().newPlainInvoice({ amount: ckbToShannons("1"), currency: "Fibt", description: "P1 plain", expirySec: 3600 });
await power(phone.id, false);
let t0 = Date.now();
let p1: Record<string, unknown>;
try {
  const r = await ifeoma.sendPayment({ invoice: plain.invoice_address, timeoutSec: 60 });
  let st = r.status, err: string | null | undefined = r.failed_error;
  while (st !== "Failed" && st !== "Success" && Date.now() - t0 < 90_000) { await sleep(500); const g = await ifeoma.getPayment(r.payment_hash); st = g.status; err = g.failed_error; }
  p1 = { accepted: true, finalStatus: st, error: err, ms: Date.now() - t0 };
} catch (e) { p1 = { accepted: false, error: (e as Error).message, ms: Date.now() - t0 }; }
out.P1 = p1; console.log("P1", p1);

// ---- P2 + P4 + P5 + P7: a delivery while off, measured end to end ----
const d = await api("/deliveries", { phoneId: phone.id, amountCkb: "1", wait: "1d", from: "ifeoma", tag: "probe" });
const held = await waitState(d.id, ["Deferred"]);
const planned = 24 * 3600e3 + (161 + 79 + 15 + 60) * 60e3;
out.P2 = { requestedFinalExpiryDeltaMs: planned, createdAt: held.createdAt, measuredExpiry: held.leg1TlcExpiry,
  measuredMinusRequestedMs: held.leg1TlcExpiry - (held.createdAt + planned) };
console.log("P2", out.P2);
const tw = Date.now();
await api(`/phones/${phone.id}/power`, { on: true });
const evs: { step: string; ms?: number }[] = [];
for (let i = 0; i < 240; i++) {
  const e = await api(`/events?format=json&since=0&phone=${phone.id}`);
  const s = await api(`/deliveries/${d.id}`);
  if (s.state === "InFlight") break;
  await sleep(250);
}
const tInflight = Date.now() - tw;
const inv = await phoneRpc().getInvoice(d.hash);
out.P4 = { postInvoice: (await post.getInvoice(d.hash)).status, phoneInvoice: inv.status, sameHash: true };
const done = await openWhenArrived(d.id, phone.secretFor(d.hash));
const fin = done.state === "Succeeded" ? done : await waitState(d.id, ["Succeeded", "Failed"]);
const settling = fin.timeline.find((t: any) => t.state === "SettlingUpstream")?.at;
const succeeded = fin.timeline.find((t: any) => t.state === "Succeeded")?.at;
const pay = await post.getPayment(d.hash);
out.P5 = { postLearnedPreimage: pay.payment_preimage === phone.secretFor(d.hash), leg1SettleMs: settling && succeeded ? succeeded - settling : null };
out.P7 = { wakeToLeg2SentMs: tInflight, wakeToLandedMs: Date.now() - tw, deliveryId: d.id };
console.log("P4", out.P4, "P5", out.P5, "P7", out.P7);

// ---- P6: restart the post office node while legs are held ----
await power(phone.id, false);
const held6: any[] = [];
for (let i = 0; i < 3; i++) held6.push(await api("/deliveries", { phoneId: phone.id, amountCkb: "1", wait: "1d", from: i % 2 ? "sender2" : "ifeoma", tag: "probe-restart" }));
for (const h of held6) await waitState(h.id, ["Deferred"]);
const tr = Date.now();
await stopNode("post");
await startNode("post");
await waitRpc("post", 120_000);
const upMs = Date.now() - tr;
const after = [];
for (const h of held6) after.push((await post.getInvoice(h.hash)).status);
await power(phone.id, true);
const results = [];
for (const h of held6) {
  const o = await openWhenArrived(h.id, phone.secretFor(h.hash), 240_000);
  results.push((o.state === "Succeeded" ? o : await waitState(h.id, ["Succeeded", "Failed"])).state);
}
out.P6 = { restartToRpcMs: upMs, statusAfterRestart: after, finalStates: results };
console.log("P6", out.P6);
await power(phone.id, true);
console.log("run", writeRun("probe", out));
