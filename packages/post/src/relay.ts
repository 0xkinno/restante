// The delivery clerk. One step function per delivery, driven by a tick, by node events and by explicit actions
// (recall, release). Decisions are pure; every side effect goes through injected I/O so the same code runs
// against real fnn nodes and against the in-memory fake in the tests.
//
// Rules:
//  - Intent first: the state (and pending action) is saved BEFORE the RPC call that causes the transition.
//  - Every transition is idempotent: re-running a step after a crash converges on the same result.
//  - Fail closed: no leg 2 after lastDispatchAt; if leg 2 has not settled by its own deadline, both legs are
//    cancelled and the money goes back to the sender.
//  - Nothing here can settle leg 1 without the secret, and the secret only exists on the recipient's phone
//    until the phone settles leg 2.
import { opens, type Hex } from "@restante/fiber";
import { clock, mayDispatch, planLeg1, LEG2_DELTA_MS, LEG2_SETTLE_BUDGET_MS, HOP_DELTA_MS, MIN } from "./clock.ts";

export type State = "Addressed" | "Deferred" | "Dispatching" | "InFlight" | "SettlingUpstream" | "Succeeded" | "Failed";
export type FailReason = "clock" | "recall" | "unpaid" | "late" | "permanent";
export const FINAL: State[] = ["Succeeded", "Failed"];

export interface TimelineEntry { state: State | string; at: number; note?: string }

export interface Delivery {
  id: string;
  hash: Hex;
  phoneId: string;
  phoneNode: string;
  sender: string;              // demo sender node name, or "external"
  amount: bigint;              // what lands on the phone (shannons)
  fee: bigint;                 // post office fee, charged only on delivery (shannons)
  waitMs: number;
  waitUntil: number;           // createdAt + waitMs
  state: State;
  pendingAction?: string | null;
  leg1Invoice?: string | null;
  leg1TlcExpiry?: number | null;
  returnAt?: number | null;
  lastDispatchAt?: number | null;
  boundBy?: "sender" | "route" | null;
  leg2Invoice?: string | null;
  leg2DispatchedAt?: number | null;
  leg2Deadline?: number | null;
  preimage?: Hex | null;
  reason?: FailReason | null;
  recallRequested?: boolean;
  wokeAt?: number | null;
  createdAt: number;
  updatedAt: number;
  timeline: TimelineEntry[];
}

export type InvoiceStatus = "Open" | "Received" | "Paid" | "Cancelled" | "Expired";
export type PaymentStatus = "Created" | "Inflight" | "Success" | "Failed";

/** What the clerk needs from Fiber. Implemented over FiberRpc in the API and by FakeNet in tests. */
export interface RelayIO {
  now(): number;
  save(d: Delivery): Promise<void>;
  // post office node
  postInvoiceStatus(hash: Hex): Promise<InvoiceStatus | null>;
  postHeldExpiry(hash: Hex): Promise<number | null>;
  postSettle(hash: Hex, preimage: Hex): Promise<void>;
  postCancel(hash: Hex): Promise<void>;
  postPay(invoice: string, finalTlcExpiryDeltaMs: number, tlcExpiryLimitMs: number): Promise<void>;
  postPayment(hash: Hex): Promise<{ status: PaymentStatus; preimage?: Hex | null; error?: string | null; updatedAt?: number } | null>;
  // the phone's node
  phoneOnline(node: string): Promise<boolean>;
  phoneNewInvoice(node: string, a: { hash: Hex; amount: bigint; finalExpiryDeltaMs: number; description: string }): Promise<string>;
  phoneInvoiceStatus(node: string, hash: Hex): Promise<{ status: InvoiceStatus; invoice: string } | null>;
  phoneSettle(node: string, hash: Hex, preimage: Hex): Promise<void>;
  phoneCancel(node: string, hash: Hex): Promise<void>;
  fault?(name: string): boolean;
  emit?(d: Delivery, kind: string): void;
}

export function transition(d: Delivery, state: State | string, at: number, patch: Partial<Delivery> = {}, note?: string): Delivery {
  const next: Delivery = { ...d, ...patch, updatedAt: at, timeline: [...d.timeline, { state, at, ...(note ? { note } : {}) }] };
  if ((["Addressed", "Deferred", "Dispatching", "InFlight", "SettlingUpstream", "Succeeded", "Failed"] as string[]).includes(state)) next.state = state as State;
  return next;
}

const msg = (e: unknown) => (e instanceof Error ? e.message : String(e));
const isAlready = (e: unknown, re: RegExp) => re.test(msg(e));

export class Relay {
  private locks = new Map<string, Promise<unknown>>();
  constructor(private io: RelayIO) {}

  /** Serialise all work on one hash (one leg 2 per hash, ever). */
  async withLock<T>(hash: string, fn: () => Promise<T>): Promise<T> {
    const prev = this.locks.get(hash) ?? Promise.resolve();
    let release!: () => void;
    const mine = new Promise<void>((r) => (release = r));
    const chained = prev.then(() => mine);
    this.locks.set(hash, chained);
    await prev;
    try { return await fn(); } finally {
      release();
      if (this.locks.get(hash) === chained) this.locks.delete(hash);
    }
  }

  private async put(d: Delivery, kind = "update"): Promise<Delivery> {
    await this.io.save(d);
    this.io.emit?.(d, kind);
    return d;
  }

  /** Advance one delivery as far as it can go right now. */
  step(d0: Delivery): Promise<Delivery> {
    return this.withLock(d0.hash, async () => {
      let d = d0;
      for (let i = 0; i < 6; i++) {
        const next = await this.once(d);
        if (next === d) break;
        d = next;
        if (FINAL.includes(d.state)) break;
      }
      return d;
    });
  }

  private async once(d: Delivery): Promise<Delivery> {
    const io = this.io;
    const now = io.now();
    switch (d.state) {
      case "Addressed": {
        const s = await io.postInvoiceStatus(d.hash);
        if (s === "Received") {
          const exp = await io.postHeldExpiry(d.hash);
          if (exp == null) return d; // TLC not visible yet; next tick
          const c = clock({ tlcExpiryMs: exp, waitUntilMs: d.waitUntil });
          return this.put(transition(d, "Deferred", now, {
            leg1TlcExpiry: exp, returnAt: c.returnAt, lastDispatchAt: c.lastDispatchAt, boundBy: c.boundBy,
          }, `held at the post office; returns ${new Date(c.returnAt).toISOString()} (${c.boundBy})`), "held");
        }
        if (s === "Cancelled" || s === "Expired") return this.put(transition(d, "Failed", now, { reason: "unpaid" }, `leg 1 ${s.toLowerCase()} before payment`), "failed");
        return d;
      }

      case "Deferred": {
        if (d.recallRequested) return this.returnToSender(d, "recall", now);
        if (now >= (d.returnAt ?? 0)) return this.returnToSender(d, "clock", now);
        // Re-check that leg 1 is still held (a restart or a fail-back would show here).
        const s = await io.postInvoiceStatus(d.hash);
        if (s === "Cancelled" || s === "Expired") return this.put(transition(d, "Failed", now, { reason: "permanent" }, `leg 1 ${s.toLowerCase()} by the node`), "failed");
        if (!(await io.phoneOnline(d.phoneNode))) return d;
        const lateFault = io.fault?.("late-dispatch") ?? false;
        if (!mayDispatch({ lastDispatchAt: d.lastDispatchAt!, returnAt: d.returnAt! }, lateFault ? Number.MAX_SAFE_INTEGER : now)) {
          return this.returnToSender(d, "late", now);
        }
        const retryAfter = /^retry-after:(\d+)$/.exec(d.pendingAction ?? "");
        if (retryAfter && now < Number(retryAfter[1])) return d;
        // Intent first. The timeline only records the dispatch once leg 2 is actually on its way.
        return this.put({ ...d, state: "Dispatching", pendingAction: "leg2-invoice", wokeAt: d.wokeAt ?? now, updatedAt: now }, "dispatching");
      }

      case "Dispatching": {
        if (now >= (d.lastDispatchAt ?? 0)) return this.returnToSender(d, "late", now);
        // 1. leg-2 hold invoice at the phone's node, on the SAME hash (idempotent).
        let leg2 = d.leg2Invoice ?? null;
        if (!leg2) {
          const existing = await io.phoneInvoiceStatus(d.phoneNode, d.hash).catch(() => null);
          if (existing && existing.status === "Open") leg2 = existing.invoice;
          else if (!existing) {
            try {
              leg2 = await io.phoneNewInvoice(d.phoneNode, { hash: d.hash, amount: d.amount, finalExpiryDeltaMs: LEG2_DELTA_MS, description: `restante ${d.id}` });
            } catch (e) {
              if (!(await io.phoneOnline(d.phoneNode))) return this.put({ ...d, state: "Deferred", pendingAction: null, updatedAt: now }, "deferred");
              throw e;
            }
          } else if (existing.status === "Received") {
            // leg 2 already arrived (crash after send): move on.
            return this.put(transition(d, "InFlight", now, { leg2Invoice: existing.invoice, pendingAction: null }, "leg 2 is at the phone"), "inflight");
          }
          if (!leg2) return d;
          d = await this.put({ ...d, leg2Invoice: leg2, pendingAction: "leg2-send", updatedAt: now });
        }
        // 2. Intent first, then send leg 2 from the post office.
        const deadline = Math.min(d.lastDispatchAt! + LEG2_SETTLE_BUDGET_MS, now + LEG2_SETTLE_BUDGET_MS);
        d = await this.put({ ...d, pendingAction: "leg2-send", leg2DispatchedAt: now, leg2Deadline: deadline, updatedAt: now });
        try {
          // A one-hop payment still needs tlc_expiry_limit >= final delta + the channel's tlc_expiry_delta (FINDINGS F1).
          await io.postPay(d.leg2Invoice!, LEG2_DELTA_MS, LEG2_DELTA_MS + HOP_DELTA_MS + 30 * MIN);
        } catch (e) {
          if (!isAlready(e, /already exists|session already/i)) {
            const note = `waiting for a route to the phone: ${msg(e).replace(/^send_payment: /, "").slice(0, 120)}`;
            const quiet = d.timeline.at(-1)?.note === note;
            const back = { state: "Deferred" as State, pendingAction: `retry-after:${io.now() + 2000}`, leg2DispatchedAt: null, leg2Deadline: null };
            return this.put(quiet ? { ...d, ...back, updatedAt: io.now() } : transition(d, "Deferred", io.now(), back, note), "deferred");
          }
        }
        const woke = d.wokeAt ?? now;
        d = transition(d, "Dispatching", woke, {}, "phone is back; leg 2 addressed on the same hash");
        return this.put(transition(d, "InFlight", io.now(), { pendingAction: null }, "post office sent leg 2"), "inflight");
      }

      case "InFlight": {
        const pay = await io.postPayment(d.hash);
        if (pay?.status === "Success" && pay.preimage) {
          return this.put(transition(d, "SettlingUpstream", now, { preimage: pay.preimage, pendingAction: "leg1-settle" }, "phone opened it; settling leg 1 with the same secret"), "settling");
        }
        if (pay?.status === "Failed") {
          // Leg 2 did not land (phone dropped). Back to waiting if the clock still allows.
          // Ignore a failed session that predates this dispatch (an earlier attempt's record).
          if (d.leg2DispatchedAt && pay.updatedAt && pay.updatedAt < d.leg2DispatchedAt) return d;
          return this.put(transition(d, "Deferred", now, { pendingAction: null, leg2DispatchedAt: null, leg2Deadline: null }, `leg 2 did not land: ${pay.error ?? "unknown"}`), "deferred");
        }
        if (now >= (d.leg2Deadline ?? Number.MAX_SAFE_INTEGER)) {
          // The phone never opened it in time: cancel leg 2 at the phone, then leg 1. Nobody loses.
          await io.phoneCancel(d.phoneNode, d.hash).catch(() => undefined);
          return this.returnToSender(d, "clock", now);
        }
        return d;
      }

      case "SettlingUpstream": {
        const s = await io.postInvoiceStatus(d.hash);
        if (s === "Paid") return this.put(transition(d, "Succeeded", now, { pendingAction: null }, "delivered; sender holds the secret as the receipt"), "delivered");
        try {
          await io.postSettle(d.hash, d.preimage!);
        } catch (e) {
          if (!isAlready(e, /already|Paid/i)) throw e;
        }
        const after = await io.postInvoiceStatus(d.hash);
        if (after === "Paid") return this.put(transition(d, "Succeeded", io.now(), { pendingAction: null }, "delivered; sender holds the secret as the receipt"), "delivered");
        return d;
      }
      default:
        return d;
    }
  }

  private async returnToSender(d: Delivery, reason: FailReason, now: number): Promise<Delivery> {
    d = await this.put({ ...d, pendingAction: "leg1-cancel", reason, updatedAt: now });
    try {
      await this.io.postCancel(d.hash);
    } catch (e) {
      const s = await this.io.postInvoiceStatus(d.hash);
      if (s !== "Cancelled" && s !== "Expired") throw e;
    }
    const note = reason === "recall" ? "recalled by the sender; money back, no fee"
      : reason === "late" ? "phone woke after the last safe moment; returned, no fee"
      : "return time reached; money back, no fee";
    return this.put(transition(d, "Failed", this.io.now(), { pendingAction: null, reason }, note), "returned");
  }

  /** Sender recall: only while the payment is still waiting. */
  async recall(d: Delivery): Promise<Delivery> {
    if (d.state !== "Deferred" && d.state !== "Addressed") throw new Error(`cannot recall in state ${d.state}`);
    if (d.state === "Addressed") {
      return this.withLock(d.hash, async () => {
        await this.io.postCancel(d.hash).catch(() => undefined);
        return this.put(transition(d, "Failed", this.io.now(), { reason: "recall" }, "recalled before payment"), "returned");
      });
    }
    return this.step({ ...d, recallRequested: true });
  }

  /**
   * The phone hands over its secret. Accepted only while leg 2 is Received at the phone's node, and only if
   * the secret opens the hash. The phone's node then settles leg 2, which is what pays the phone.
   */
  async release(d: Delivery, preimage: Hex): Promise<Delivery> {
    if (!opens(preimage, d.hash)) throw new Error("Hash mismatch: that secret does not open this payment");
    return this.withLock(d.hash, async () => {
      if (d.state !== "InFlight") throw new Error(`nothing to open: delivery is ${d.state}`);
      const inv = await this.io.phoneInvoiceStatus(d.phoneNode, d.hash);
      if (!inv || inv.status !== "Received") throw new Error("leg 2 has not reached the phone yet");
      const secret = this.io.fault?.("wrong-secret") ? (("0x" + "00".repeat(32)) as Hex) : preimage;
      await this.io.phoneSettle(d.phoneNode, d.hash, secret);
      return this.put(transition(d, "InFlight", this.io.now(), {}, "phone opened the envelope (leg 2 settled with its secret)"), "opened");
    });
  }

  /** What the sender passes to send_payment for leg 1. */
  static leg1Plan(waitMs: number) { return planLeg1(waitMs); }
}
