// Phase 2 spike against live testnet nodes:
//  A. one delivery with the phone OFF at send time, then switched on: must land.
//  B. one delivery returned to the sender (sender recall while waiting).
import { api, newPhone, power, waitState, openWhenArrived, writeRun } from "./lib.ts";

const out: Record<string, unknown> = { startedAt: new Date().toISOString() };
const phone = await newPhone("mama");
console.log("phone", phone.id, "on node", phone.node);
out.offMs = await power(phone.id, false);
console.log("phone is off");

// A: deliver while off
const a = await api("/deliveries", { phoneId: phone.id, amountCkb: "1", wait: "1d", from: "ifeoma", tag: "spike" });
console.log("A sent", a.id, a.state);
const held = await waitState(a.id, ["Deferred"]);
console.log("A held; return at", new Date(held.returnAt).toISOString(), "measured expiry", new Date(held.leg1TlcExpiry).toISOString());
const wakeT = Date.now();
const onMs = await power(phone.id, true);
console.log("phone on in", onMs, "ms");
const opened = await openWhenArrived(a.id, phone.secretFor(a.hash));
const done = opened.state === "Succeeded" ? opened : await waitState(a.id, ["Succeeded", "Failed"]);
console.log("A", done.state, "wake to landed", Date.now() - wakeT, "ms");
out.delivered = { record: done, wakeToLandedMs: Date.now() - wakeT, onMs };

// B: return (recall) while the phone is off again
await power(phone.id, false);
const b = await api("/deliveries", { phoneId: phone.id, amountCkb: "1", wait: "1d", from: "ifeoma", tag: "spike" });
await waitState(b.id, ["Deferred"]);
const r = await api(`/deliveries/${b.id}/recall`, {});
console.log("B", r.state, r.reason);
out.returned = r;
console.log("run", writeRun("spike-relay", out));
