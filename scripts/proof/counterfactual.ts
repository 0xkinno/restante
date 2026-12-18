// Counterfactual: the same phone, switched off, receives N sends two ways.
//  plain:    a normal Fiber invoice from the phone, paid with send_payment while the phone is off.
//  restante: a delivery through the post office while the phone is off, then the phone is switched on.
// Raw output: runs/counterfactual-*.json
import { rpcFor } from "../../apps/post/src/nodes.ts";
import { ckbToShannons } from "@restante/fiber";
import { api, newPhone, power, openWhenArrived, waitState, writeRun, sleep } from "../lib.ts";

const N = Number(process.env.N ?? 20);
const NODE = process.env.PHONE ?? "guest3";
const ifeoma = rpcFor("ifeoma");
const phone = await newPhone(NODE, N + 5);
if (phone.node !== NODE) throw new Error(`expected ${NODE}, got ${phone.node}`);
const out: Record<string, any> = { startedAt: new Date().toISOString(), phoneNode: NODE, n: N, plain: [], restante: [] };

// Plain invoices must be made while the phone is on (an off phone cannot make one).
await power(phone.id, true);
const invoices: string[] = [];
for (let i = 0; i < N; i++) invoices.push((await rpcFor(NODE).newPlainInvoice({ amount: ckbToShannons("1"), currency: "Fibt", description: `plain ${i}`, expirySec: 7200 })).invoice_address);
await power(phone.id, false);
console.log("phone off; plain sends");

for (const inv of invoices) {
  const t0 = Date.now();
  try {
    const r = await ifeoma.sendPayment({ invoice: inv, timeoutSec: 60 });
    let st = r.status, err = r.failed_error;
    while (st !== "Failed" && st !== "Success" && Date.now() - t0 < 90_000) { await sleep(500); const g = await ifeoma.getPayment(r.payment_hash); st = g.status; err = g.failed_error; }
    out.plain.push({ status: st, error: err ?? null, ms: Date.now() - t0 });
  } catch (e) { out.plain.push({ status: "Rejected", error: (e as Error).message, ms: Date.now() - t0 }); }
}
console.log("plain done", out.plain.map((p: any) => p.status).join(","));

console.log("restante sends while off");
const ids: { id: string; hash: string }[] = [];
for (let i = 0; i < N; i++) {
  const d = await api("/deliveries", { phoneId: phone.id, amountCkb: "1", wait: "1d", from: "ifeoma", tag: "counterfactual" });
  ids.push({ id: d.id, hash: d.hash });
}
for (const x of ids) await waitState(x.id, ["Deferred"], 180_000);
console.log("all held; switching on");
const tw = Date.now();
await power(phone.id, true);
const results = await Promise.all(ids.map(async (x) => {
  try { await openWhenArrived(x.id, phone.secretFor(x.hash), 600_000); } catch (e) { return { id: x.id, state: "error", error: (e as Error).message }; }
  const f = await waitState(x.id, ["Succeeded", "Failed"], 600_000);
  return { id: x.id, state: f.state, reason: f.reason, leg1Settled: f.leg1SettledAt ?? null };
}));
out.restante = results;
out.wakeToAllSettledMs = Date.now() - tw;
const plainDelivered = out.plain.filter((p: any) => p.status === "Success").length;
const restanteDelivered = results.filter((r) => r.state === "Succeeded").length;
const errs = [...new Set(out.plain.map((p: any) => p.error).filter(Boolean))];
out.summary = { sends: N, plainDelivered, restanteDelivered, plainError: errs[0] ?? null, wakeToAllSettledMs: out.wakeToAllSettledMs };
console.log(out.summary);
console.log("run", writeRun("counterfactual", out));
