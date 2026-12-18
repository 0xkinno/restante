import { test } from "node:test";
import assert from "node:assert/strict";
import {
  planLeg1, clock, mayDispatch, failBackAt, MIN, HOUR, DAY, FAILBACK_MS, LEG2_SETTLE_BUDGET_MS, SAFETY_MS,
  MIN_FINAL_DELTA_MS, MAX_FINAL_DELTA_MS, RESERVED_AFTER_DISPATCH_MS, WAIT_PRESETS,
} from "../src/clock.ts";

test("the reserved tail is fail-back + leg-2 budget + safety (161 + 79 + 15 min)", () => {
  assert.equal(LEG2_SETTLE_BUDGET_MS, 79 * MIN);
  assert.equal(RESERVED_AFTER_DISPATCH_MS, (161 + 79 + 15) * MIN);
});

test("leg 1 asks for wait + reserved tail + 1 h slack", () => {
  const p = planLeg1(DAY);
  assert.equal(p.finalExpiryDeltaMs, DAY + RESERVED_AFTER_DISPATCH_MS + HOUR);
  assert.equal(p.finalTlcExpiryDeltaMs, p.finalExpiryDeltaMs);
  assert.equal(p.tlcExpiryLimitMs, p.finalExpiryDeltaMs + 4 * HOUR + 30 * MIN);
  assert.equal(p.capped, false);
});

test("leg 1 never asks below fnn's 160 min minimum", () => {
  assert.ok(planLeg1(1).finalExpiryDeltaMs >= MIN_FINAL_DELTA_MS);
});

test("14-day ceiling: a 14-day wait is capped to 14 days minus 1 h", () => {
  const p = planLeg1(14 * DAY);
  assert.equal(p.finalExpiryDeltaMs, MAX_FINAL_DELTA_MS - HOUR);
  assert.equal(p.capped, true);
  for (const w of Object.values(WAIT_PRESETS)) assert.ok(planLeg1(w).finalExpiryDeltaMs <= MAX_FINAL_DELTA_MS);
});

test("rejects a non-positive wait", () => {
  assert.throws(() => planLeg1(0));
  assert.throws(() => planLeg1(-5));
});

test("returnAt is the sender's choice when the route allows it", () => {
  const now = 1_000_000_000_000;
  const p = planLeg1(DAY);
  const c = clock({ tlcExpiryMs: now + p.finalExpiryDeltaMs, waitUntilMs: now + DAY });
  assert.equal(c.returnAt, now + DAY);
  assert.equal(c.boundBy, "sender");
  assert.equal(c.lastDispatchAt, now + DAY + HOUR);
});

test("returnAt is the route's limit when the measured expiry is shorter than requested", () => {
  const now = 1_000_000_000_000;
  const measured = now + 6 * HOUR; // the route gave far less than a day
  const c = clock({ tlcExpiryMs: measured, waitUntilMs: now + DAY });
  assert.equal(c.boundBy, "route");
  assert.equal(c.returnAt, measured - FAILBACK_MS - LEG2_SETTLE_BUDGET_MS - SAFETY_MS);
  assert.equal(c.returnAt, c.lastDispatchAt);
});

test("a wake 1 s before lastDispatchAt dispatches; 1 s after, and exactly at, does not", () => {
  const c = clock({ tlcExpiryMs: 10 * DAY, waitUntilMs: 20 * DAY });
  assert.equal(mayDispatch(c, c.lastDispatchAt - 1000), true);
  assert.equal(mayDispatch(c, c.lastDispatchAt), false);
  assert.equal(mayDispatch(c, c.lastDispatchAt + 1000), false);
});

test("no dispatch after the sender's return time even if the route allows more", () => {
  const c = clock({ tlcExpiryMs: 10 * DAY, waitUntilMs: 2 * DAY });
  assert.equal(mayDispatch(c, 2 * DAY + 1), false);
  assert.equal(mayDispatch(c, 2 * DAY - 1), true);
});

test("leg 2 lands before fnn would fail leg 1 back, with the safety margin to spare", () => {
  const exp = 5 * DAY;
  const c = clock({ tlcExpiryMs: exp, waitUntilMs: 9 * DAY });
  const worstLeg2Settled = c.lastDispatchAt + LEG2_SETTLE_BUDGET_MS;
  assert.equal(failBackAt(exp) - worstLeg2Settled, SAFETY_MS);
});
