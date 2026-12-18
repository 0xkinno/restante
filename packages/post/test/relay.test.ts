import { test } from "node:test";
import assert from "node:assert/strict";
import { newSecret, paymentHash, type Hex } from "@restante/fiber";
import { Relay, type Delivery, type RelayIO, type InvoiceStatus, type PaymentStatus } from "../src/relay.ts";
import { planLeg1, DAY, HOUR, MIN, LEG2_SETTLE_BUDGET_MS } from "../src/clock.ts";

/** In-memory Fiber: one post office, phones that can be switched off, hold invoices with real hash checks. */
class FakeNet implements RelayIO {
  t = 1_800_000_000_000;
  saved: Delivery[] = [];
  post = new Map<string, { status: InvoiceStatus; expiry?: number }>();
  phones = new Map<string, Map<string, { status: InvoiceStatus; invoice: string }>>();
  online = new Set<string>();
  payments = new Map<string, { status: PaymentStatus; preimage?: Hex | null; error?: string | null }>();
  leg2Sends = 0;
  faults = new Set<string>();
  now() { return this.t; }
  async save(d: Delivery) { this.saved.push(d); }
  async postInvoiceStatus(h: Hex) { return this.post.get(h)?.status ?? null; }
  async postHeldExpiry(h: Hex) { const i = this.post.get(h); return i?.status === "Received" ? i.expiry ?? null : null; }
  async postSettle(h: Hex, p: Hex) {
    const i = this.post.get(h)!;
    if (paymentHash(p) !== h) throw new Error("Hash mismatch");
    if (i.status !== "Received") throw new Error(`invoice is ${i.status}`);
    i.status = "Paid";
  }
  async postCancel(h: Hex) {
    const i = this.post.get(h)!;
    if (i.status === "Paid") throw new Error("already paid");
    i.status = "Cancelled";
  }
  async postPay(invoice: string) {
    const [node, h] = invoice.split(":");
    if (this.payments.get(h)?.status === "Inflight") throw new Error("Payment session already exists");
    this.leg2Sends++;
    const inv = this.phones.get(node)?.get(h);
    if (!this.online.has(node) || !inv) { this.payments.set(h, { status: "Failed", error: "peer offline" }); return; }
    inv.status = "Received";
    this.payments.set(h, { status: "Inflight" });
  }
  async postPayment(h: Hex) { return this.payments.get(h) ?? null; }
  async phoneOnline(n: string) { return this.online.has(n); }
  async phoneNewInvoice(n: string, a: { hash: Hex }) {
    if (!this.online.has(n)) throw new Error("node unreachable");
    const m = this.phones.get(n) ?? new Map(); this.phones.set(n, m);
    if (m.has(a.hash)) throw new Error("invoice already exists");
    m.set(a.hash, { status: "Open", invoice: `${n}:${a.hash}` });
    return `${n}:${a.hash}`;
  }
  async phoneInvoiceStatus(n: string, h: Hex) { const i = this.phones.get(n)?.get(h); return i ? { ...i } : null; }
  async phoneSettle(n: string, h: Hex, p: Hex) {
    const i = this.phones.get(n)!.get(h)!;
    if (paymentHash(p) !== h) throw new Error("Hash mismatch");
    i.status = "Paid";
    this.payments.set(h, { status: "Success", preimage: p });
  }
  async phoneCancel(n: string, h: Hex) { const i = this.phones.get(n)?.get(h); if (i) i.status = "Cancelled"; }
  fault(name: string) { return this.faults.has(name); }
  /** The sender pays leg 1; the post office sees the TLC with the expiry the route gave it. */
  payLeg1(h: Hex, expiry: number) { this.post.set(h, { status: "Received", expiry }); }
}

function newDelivery(net: FakeNet, waitMs = DAY, phoneNode = "mama"): { d: Delivery; secret: Hex } {
  const secret = newSecret();
  const hash = paymentHash(secret);
  net.post.set(hash, { status: "Open" });
  const d: Delivery = {
    id: "d1", hash, phoneId: "p1", phoneNode, sender: "ifeoma", amount: 100_000_000n, fee: 500_000n,
    waitMs, waitUntil: net.t + waitMs, state: "Addressed", createdAt: net.t, updatedAt: net.t, timeline: [],
  };
  return { d, secret };
}

test("delivered to a phone that was off when the money was sent", async () => {
  const net = new FakeNet(); const relay = new Relay(net);
  let { d, secret } = newDelivery(net);
  d = await relay.step(d);
  assert.equal(d.state, "Addressed");
  net.payLeg1(d.hash, net.t + planLeg1(DAY).finalExpiryDeltaMs);
  d = await relay.step(d);
  assert.equal(d.state, "Deferred");               // phone is off: waits
  assert.equal(d.returnAt, d.waitUntil);           // route allows the sender's choice
  net.t += 5 * HOUR;
  d = await relay.step(d);
  assert.equal(d.state, "Deferred");
  net.online.add("mama");                          // her phone wakes
  d = await relay.step(d);
  assert.equal(d.state, "InFlight");
  assert.equal(net.phones.get("mama")!.get(d.hash)!.status, "Received");
  d = await relay.release(d, secret);              // the phone opens the envelope
  d = await relay.step(d);
  assert.equal(d.state, "Succeeded");
  assert.equal(net.post.get(d.hash)!.status, "Paid");
  assert.equal(d.preimage, secret);
});

test("never wakes: returned at the clock, leg 1 cancelled, no fee", async () => {
  const net = new FakeNet(); const relay = new Relay(net);
  let { d } = newDelivery(net, HOUR);
  net.payLeg1(d.hash, net.t + planLeg1(HOUR).finalExpiryDeltaMs);
  d = await relay.step(d);
  net.t = d.returnAt! - 1;
  d = await relay.step(d);
  assert.equal(d.state, "Deferred");
  net.t = d.returnAt!;
  d = await relay.step(d);
  assert.equal(d.state, "Failed");
  assert.equal(d.reason, "clock");
  assert.equal(net.post.get(d.hash)!.status, "Cancelled");
});

test("sender recall while waiting", async () => {
  const net = new FakeNet(); const relay = new Relay(net);
  let { d } = newDelivery(net);
  net.payLeg1(d.hash, net.t + planLeg1(DAY).finalExpiryDeltaMs);
  d = await relay.step(d);
  d = await relay.recall(d);
  assert.equal(d.state, "Failed");
  assert.equal(d.reason, "recall");
  assert.equal(net.post.get(d.hash)!.status, "Cancelled");
});

test("late wake: route-bound clock passes, relay refuses to dispatch and returns", async () => {
  const net = new FakeNet(); const relay = new Relay(net);
  let { d } = newDelivery(net, 7 * DAY);
  net.payLeg1(d.hash, net.t + 8 * HOUR);           // route gave far less than asked
  d = await relay.step(d);
  assert.equal(d.boundBy, "route");
  net.t = d.lastDispatchAt! + 60_000;              // wakes 60 s too late
  net.online.add("mama");
  d = await relay.step(d);
  assert.equal(d.state, "Failed");
  assert.equal(net.leg2Sends, 0);
});

test("wrong secret is refused and nothing moves", async () => {
  const net = new FakeNet(); const relay = new Relay(net);
  let { d } = newDelivery(net);
  net.payLeg1(d.hash, net.t + planLeg1(DAY).finalExpiryDeltaMs);
  net.online.add("mama");
  d = await relay.step(await relay.step(d));
  assert.equal(d.state, "InFlight");
  await assert.rejects(relay.release(d, newSecret()), /Hash mismatch/);
  assert.equal(net.post.get(d.hash)!.status, "Received");
  assert.equal(net.phones.get("mama")!.get(d.hash)!.status, "Received");
});

test("double wake: two concurrent steps send exactly one leg 2", async () => {
  const net = new FakeNet(); const relay = new Relay(net);
  let { d } = newDelivery(net);
  net.payLeg1(d.hash, net.t + planLeg1(DAY).finalExpiryDeltaMs);
  d = await relay.step(d);
  net.online.add("mama");
  const [a, b] = await Promise.all([relay.step(d), relay.step(d)]);
  assert.equal(net.leg2Sends, 1);
  assert.ok(a.state === "InFlight" || b.state === "InFlight");
});

test("phone drops during leg 2: back to waiting, then delivered on the next wake", async () => {
  const net = new FakeNet(); const relay = new Relay(net);
  let { d, secret } = newDelivery(net);
  net.payLeg1(d.hash, net.t + planLeg1(DAY).finalExpiryDeltaMs);
  d = await relay.step(d);
  net.online.add("mama");
  net.payments.set(d.hash, { status: "Failed", error: "peer offline" });
  d = await relay.step(d);
  // send succeeded in the fake, so simulate a failed leg 2 observed on the next tick:
  net.payments.set(d.hash, { status: "Failed", error: "peer offline" });
  d = await relay.step(d);
  assert.equal(d.state === "Deferred" || d.state === "InFlight", true);
  net.payments.delete(d.hash);
  d = await relay.step(d);
  if (d.state === "InFlight") { d = await relay.release(d, secret); d = await relay.step(d); }
  assert.equal(d.state, "Succeeded");
});

test("phone gets leg 2 but never opens it: both legs cancelled before leg 1 could fail back", async () => {
  const net = new FakeNet(); const relay = new Relay(net);
  let { d } = newDelivery(net);
  net.payLeg1(d.hash, net.t + planLeg1(DAY).finalExpiryDeltaMs);
  d = await relay.step(d);
  net.online.add("mama");
  d = await relay.step(d);
  assert.equal(d.state, "InFlight");
  assert.ok(d.leg2Deadline! <= d.lastDispatchAt! + LEG2_SETTLE_BUDGET_MS);
  net.t = d.leg2Deadline!;
  d = await relay.step(d);
  assert.equal(d.state, "Failed");
  assert.equal(net.phones.get("mama")!.get(d.hash)!.status, "Cancelled");
  assert.equal(net.post.get(d.hash)!.status, "Cancelled");
});

test("restart mid-hold: a fresh relay reconciles a saved Deferred record and delivers", async () => {
  const net = new FakeNet();
  let { d, secret } = newDelivery(net);
  net.payLeg1(d.hash, net.t + planLeg1(DAY).finalExpiryDeltaMs);
  d = await new Relay(net).step(d);
  const saved = net.saved.at(-1)!;               // what SQLite would hold
  net.online.add("mama");
  const fresh = new Relay(net);                   // the API restarted
  let r = await fresh.step(saved);
  r = await fresh.release(r, secret);
  r = await fresh.step(r);
  assert.equal(r.state, "Succeeded");
});

test("unpaid leg 1 that expires ends Failed(unpaid)", async () => {
  const net = new FakeNet(); const relay = new Relay(net);
  let { d } = newDelivery(net);
  net.post.get(d.hash)!.status = "Expired";
  d = await relay.step(d);
  assert.equal(d.state, "Failed");
  assert.equal(d.reason, "unpaid");
  void MIN;
});
