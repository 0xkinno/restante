// The verifier. Runs in the browser on /verify and in CI: given a delivery's public record, it recomputes
// the hash from the revealed secret and the return clock from the recorded TLC expiry.
import { paymentHash, type Hex } from "@restante/fiber/hash";
import { clock } from "./clock.ts";

export interface PublicRecord {
  id: string; hash: Hex; state: string; preimage?: Hex | null; leg1TlcExpiry?: number | null;
  waitUntil: number; returnAt?: number | null; lastDispatchAt?: number | null; deliveredAt?: number | null;
}
export interface Check { name: string; ok: boolean | null; detail: string }

export function verifyRecord(r: PublicRecord): Check[] {
  const out: Check[] = [];
  if (r.preimage) {
    const h = paymentHash(r.preimage);
    out.push({ name: "secret opens the hash", ok: h.toLowerCase() === r.hash.toLowerCase(), detail: `ckb_hash(secret) = ${h}` });
  } else {
    out.push({ name: "secret opens the hash", ok: null, detail: r.state === "Succeeded" ? "secret missing" : "no secret: not delivered, so nothing was opened" });
  }
  if (r.leg1TlcExpiry) {
    const c = clock({ tlcExpiryMs: r.leg1TlcExpiry, waitUntilMs: r.waitUntil });
    out.push({ name: "return time recomputes", ok: c.returnAt === r.returnAt && c.lastDispatchAt === r.lastDispatchAt,
      detail: `min(${new Date(r.waitUntil).toISOString()}, expiry - 255 min) = ${new Date(c.returnAt).toISOString()}` });
    if (r.deliveredAt) out.push({ name: "landed before its return time", ok: r.deliveredAt <= c.returnAt + 79 * 60_000,
      detail: `delivered ${new Date(r.deliveredAt).toISOString()}` });
  }
  return out;
}
