// The return clock. How long a payment can wait for a switched-off phone is set by the route, not by the
// invoice: fnn v0.10.1 fails a held incoming TLC back once `expiry < now + 160 min + 60 s`
// (maintain_expiring_received_tlcs). So the post office reads the real TLC expiry of leg 1 off its channel and
// works backwards: it must dispatch leg 2 early enough that the phone can settle leg 2 and the post office can
// then settle leg 1 before leg 1 is failed back.

export const MIN = 60_000;
export const HOUR = 60 * MIN;
export const DAY = 24 * HOUR;

/** Receiver fail-back margin in fnn v0.10.1: 160 min + 60 s, rounded up to 161 min. */
export const FAILBACK_MS = 161 * MIN;
/** final_expiry_delta of the leg-2 invoice at the phone's node (the fnn minimum is 160 min). */
export const LEG2_DELTA_MS = 4 * HOUR;
/** What leg 2 leaves for the phone to settle: its delta minus the phone node's own fail-back margin. */
export const LEG2_SETTLE_BUDGET_MS = LEG2_DELTA_MS - FAILBACK_MS; // 79 min
/** Extra margin so leg 1 is always settled well before its fail-back point. */
export const SAFETY_MS = 15 * MIN;
/** Slack added on top of everything when asking for leg 1's final_expiry_delta. */
export const LEG1_SLACK_MS = 60 * MIN;
/** fnn bounds for final_expiry_delta. */
export const MIN_FINAL_DELTA_MS = 160 * MIN;
export const MAX_FINAL_DELTA_MS = 14 * DAY;
/** Per-hop tlc_expiry_delta of the post office's channels (fnn default 4 h). */
export const HOP_DELTA_MS = 4 * HOUR;

export const WAIT_PRESETS = { "1h": HOUR, "1d": DAY, "3d": 3 * DAY, "7d": 7 * DAY } as const;
export type WaitPreset = keyof typeof WAIT_PRESETS;

/** The part of leg 1's life that is reserved after the last moment we may dispatch. */
export const RESERVED_AFTER_DISPATCH_MS = FAILBACK_MS + LEG2_SETTLE_BUDGET_MS + SAFETY_MS;

export interface Leg1Plan {
  /** final_expiry_delta for the leg-1 hold invoice at the post office. */
  finalExpiryDeltaMs: number;
  /** final_tlc_expiry_delta the sender passes to send_payment. */
  finalTlcExpiryDeltaMs: number;
  /** tlc_expiry_limit the sender passes (one hop of 4 h plus 30 min slack). */
  tlcExpiryLimitMs: number;
  /** True when the wanted wait did not fit under the 14-day ceiling and was shortened. */
  capped: boolean;
}

/** What to ask Fiber for when a sender wants the payment to wait `waitMs` for the phone. */
export function planLeg1(waitMs: number): Leg1Plan {
  if (!Number.isFinite(waitMs) || waitMs <= 0) throw new Error("wait must be positive");
  const wanted = waitMs + RESERVED_AFTER_DISPATCH_MS + LEG1_SLACK_MS;
  const ceiling = MAX_FINAL_DELTA_MS - HOUR;
  const delta = Math.max(MIN_FINAL_DELTA_MS, Math.min(wanted, ceiling));
  return {
    finalExpiryDeltaMs: delta,
    finalTlcExpiryDeltaMs: delta,
    tlcExpiryLimitMs: delta + HOP_DELTA_MS + 30 * MIN,
    capped: wanted > ceiling,
  };
}

export interface Clock {
  /** Last moment the post office may start leg 2. After it, dispatch is refused (fail closed). */
  lastDispatchAt: number;
  /** When the payment goes back to the sender if it has not landed. */
  returnAt: number;
  /** Which limit set returnAt. */
  boundBy: "sender" | "route";
}

/**
 * The clock, from the MEASURED leg-1 TLC expiry.
 *   lastDispatchAt = tlcExpiry - FAILBACK - LEG2_SETTLE_BUDGET - SAFETY
 *   returnAt       = min(waitUntil, lastDispatchAt)
 */
export function clock(a: { tlcExpiryMs: number; waitUntilMs: number }): Clock {
  const lastDispatchAt = a.tlcExpiryMs - RESERVED_AFTER_DISPATCH_MS;
  const bySender = a.waitUntilMs <= lastDispatchAt;
  return { lastDispatchAt, returnAt: bySender ? a.waitUntilMs : lastDispatchAt, boundBy: bySender ? "sender" : "route" };
}

/** May leg 2 start now? Strictly before lastDispatchAt and returnAt. */
export const mayDispatch = (c: Pick<Clock, "lastDispatchAt" | "returnAt">, now: number) => now < c.lastDispatchAt && now < c.returnAt;

/** The moment fnn itself would fail leg 1 back (for display and for /verify). */
export const failBackAt = (tlcExpiryMs: number) => tlcExpiryMs - FAILBACK_MS;
