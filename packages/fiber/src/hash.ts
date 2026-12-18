// The secret and its hash. This exact file runs in the recipient's browser (/phone, /verify) and on the
// post office, so the check a judge runs in the browser is byte-for-byte the check the server runs.
// fnn's default hash_algorithm "ckb_hash" is blake2b-256 with personalisation "ckb-default-hash".
import { ccc } from "@ckb-ccc/core";

export type Hex = `0x${string}`;

const toHex = (b: Uint8Array): Hex => `0x${Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("")}` as Hex;

/** 32 random bytes from the platform CSPRNG (browser or Node 20+ global crypto). */
export function newSecret(): Hex {
  return toHex(globalThis.crypto.getRandomValues(new Uint8Array(32)));
}

/** payment_hash = ckb_hash(secret). */
export function paymentHash(secret: Hex): Hex {
  return ccc.hashCkb(secret) as Hex;
}

export function isHash32(x: unknown): x is Hex {
  return typeof x === "string" && /^0x[0-9a-f]{64}$/i.test(x);
}

/** True when the secret opens the payment hash. */
export function opens(secret: Hex, hash: Hex): boolean {
  return isHash32(secret) && isHash32(hash) && paymentHash(secret).toLowerCase() === hash.toLowerCase();
}
