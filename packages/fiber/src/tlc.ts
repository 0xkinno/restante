// Read the real TLC expiry for a payment hash off the node's channels. The return clock is built on this
// measured number, never on what the invoice asked for.
import type { Channel, PendingTlc } from "./rpc.ts";
import type { Hex } from "./units.ts";

export interface HeldTlc { channelId: Hex; tlcId: Hex; amount: bigint; expiryMs: number; status: string }

function statusName(s: unknown): string {
  if (typeof s === "string") return s;
  if (s && typeof s === "object") {
    const [k, v] = Object.entries(s as Record<string, unknown>)[0] ?? [];
    return v && typeof v === "string" ? `${k}:${v}` : String(k ?? "unknown");
  }
  return "unknown";
}

/** A TLC counts as held only while it is committed; RemoveAckConfirmed and friends are finished. */
export function isHeld(t: PendingTlc): boolean {
  const s = statusName(t.status);
  return /Committed/i.test(s) && !/Remove/i.test(s);
}

export function findTlcs(channels: Channel[], hash: Hex): HeldTlc[] {
  const out: HeldTlc[] = [];
  for (const c of channels) {
    for (const t of c.pending_tlcs ?? []) {
      if (t.payment_hash.toLowerCase() !== hash.toLowerCase()) continue;
      out.push({ channelId: c.channel_id, tlcId: t.id, amount: BigInt(t.amount), expiryMs: Number(BigInt(t.expiry)), status: statusName(t.status) });
    }
  }
  return out;
}

/** Earliest expiry among held TLCs for this hash (the binding one), or null if none is held. */
export function heldExpiry(channels: Channel[], hash: Hex): number | null {
  const held = findTlcs(channels, hash).filter((t) => /Committed/i.test(t.status) && !/Remove/i.test(t.status));
  if (!held.length) return null;
  return Math.min(...held.map((t) => t.expiryMs));
}
