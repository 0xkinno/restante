import { test } from "node:test";
import assert from "node:assert/strict";
import { ckbToShannons, shannonsToCkb, feeFor, hex } from "../src/units.ts";
import { newSecret, paymentHash, opens } from "../src/hash.ts";
import { peerId } from "../src/peer.ts";
import { heldExpiry, findTlcs } from "../src/tlc.ts";

test("CKB to shannons is exact, never float", () => {
  assert.equal(ckbToShannons("1"), 100_000_000n);
  assert.equal(ckbToShannons("0.00000001"), 1n);
  assert.equal(ckbToShannons(12.5), 1_250_000_000n);
  assert.equal(shannonsToCkb(1_250_000_000n), "12.5");
  assert.throws(() => ckbToShannons("1.123456789"));
  assert.equal(hex(100_000_000n), "0x5f5e100");
});

test("fee rounds up for the sender", () => {
  assert.equal(feeFor(100_000_000n, 50), 500_000n);
  assert.equal(feeFor(1n, 50), 1n);
  assert.equal(feeFor(0n, 50), 0n);
});

test("secret opens its own hash and no other", () => {
  const s = newSecret(); const h = paymentHash(s);
  assert.match(h, /^0x[0-9a-f]{64}$/);
  assert.ok(opens(s, h));
  assert.ok(!opens(newSecret(), h));
});

test("ckb_hash matches the known empty-input vector", () => {
  // blake2b-256("", personal="ckb-default-hash")
  assert.equal(paymentHash("0x"), "0x44f4c69744d5f8c55d642062949dcae49bc4e7ef43d388c5a12f42b5633d163e");
});

test("peer id of a known bootnode pubkey has the Qm prefix", () => {
  const id = peerId("02" + "11".repeat(32));
  assert.match(id, /^Qm[1-9A-HJ-NP-Za-km-z]{44}$/);
});

test("held TLC expiry ignores removed TLCs and takes the earliest", () => {
  const H = ("0x" + "ab".repeat(32)) as `0x${string}`;
  const ch = (tlcs: any[]) => ({ channel_id: "0x01", pending_tlcs: tlcs }) as any;
  const chans = [
    ch([{ id: "0x1", amount: "0x10", payment_hash: H, expiry: hex(5000), status: { Inbound: "Committed" } }]),
    ch([{ id: "0x2", amount: "0x10", payment_hash: H, expiry: hex(3000), status: { Inbound: "RemoveAckConfirmed" } }]),
  ];
  assert.equal(findTlcs(chans, H).length, 2);
  assert.equal(heldExpiry(chans, H), 5000);
  assert.equal(heldExpiry([], H), null);
});
