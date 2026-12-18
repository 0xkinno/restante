// RelayIO over real fnn nodes. Every call is counted (fiber_calls). Phone "online" means: its fnn process
// answers, the post office is connected to it as a peer, and their channel is ready.
import { FiberRpc, heldExpiry, multiaddr, type Hex } from "@restante/fiber";
import type { RelayIO, Delivery } from "@restante/relay";
import { recordCall, saveDelivery } from "./db.ts";
import { spec, rpcAlive, topology, ROOT } from "./nodes.ts";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { bus } from "./bus.ts";

export const rpc = (name: string) => new FiberRpc(name, `http://127.0.0.1:${spec(name).rpc}`, recordCall);
export const post = rpc("post");
export const currency = topology.currency;

// Public keys are recorded in infra/fnn/nodes.json so a phone that is switched off can still be recognised.
const pubkeys = new Map<string, string>(
  (JSON.parse(readFileSync(join(ROOT, "infra/fnn/nodes.json"), "utf8")).nodes as { name: string; pubkey?: string }[])
    .filter((n) => n.pubkey).map((n) => [n.name, n.pubkey!]),
);
export async function pubkeyOf(name: string): Promise<string> {
  if (!pubkeys.has(name)) pubkeys.set(name, (await rpc(name).nodeInfo()).pubkey);
  return pubkeys.get(name)!;
}

export function faultOn(name: string): boolean {
  return (process.env.RESTANTE_FAULT ?? "").split(",").map((s) => s.trim()).includes(name);
}

export interface PhoneLink { process: boolean; peer: boolean; channel: string | null; ready: boolean; outboundCkb: number | null }

/** The post office's view of one phone node. */
export async function phoneLink(node: string): Promise<PhoneLink> {
  const proc = await rpcAlive(node, 1500);
  let channel: string | null = null; let ready = false; let peer = false; let outbound: number | null = null;
  try {
    const pk = await pubkeyOf(node);
    const [chs, peers] = await Promise.all([post.listChannels(pk), post.listPeers()]);
    const c = chs.channels.find((x) => !/Closed/i.test(x.state.state_name));
    channel = c?.state.state_name ?? null;
    outbound = c ? Number(BigInt(c.local_balance) / 100_000_000n) : null;
    peer = peers.peers.some((p) => p.pubkey === pk);
    ready = proc && peer && channel === "ChannelReady" && (c?.enabled ?? true);
  } catch { /* post unreachable */ }
  return { process: proc, peer, channel, ready, outboundCkb: outbound };
}

const onlineCache = new Map<string, { at: number; v: boolean }>();
export async function phoneOnline(node: string): Promise<boolean> {
  const c = onlineCache.get(node);
  if (c && Date.now() - c.at < 1500) return c.v;
  const v = (await phoneLink(node)).ready;
  onlineCache.set(node, { at: Date.now(), v });
  return v;
}
export const forgetOnline = (node: string) => onlineCache.delete(node);

/** Ask the post office to dial a phone node it already has a channel with. */
export async function dialPhone(node: string) {
  await post.connectPeer(multiaddr("127.0.0.1", spec(node).p2p, await pubkeyOf(node))).catch(() => undefined);
}

export const io: RelayIO = {
  now: () => Date.now(),
  async save(d: Delivery) { saveDelivery(d); },
  async postInvoiceStatus(h: Hex) {
    try { return (await post.getInvoice(h)).status; } catch (e) { if (/not found/i.test((e as Error).message)) return null; throw e; }
  },
  async postHeldExpiry(h: Hex) { return heldExpiry((await post.listChannels()).channels, h); },
  async postSettle(h: Hex, p: Hex) { await post.settleInvoice(h, p); },
  async postCancel(h: Hex) { await post.cancelInvoice(h); },
  async postPay(invoice: string, finalMs: number, limitMs: number) {
    if (faultOn("slow-wake")) await new Promise((r) => setTimeout(r, 20_000));
    await post.sendPayment({ invoice, finalTlcExpiryDeltaMs: finalMs, tlcExpiryLimitMs: limitMs, timeoutSec: 120 });
  },
  async postPayment(h: Hex) {
    try {
      const p = await post.getPayment(h);
      return { status: p.status, preimage: p.payment_preimage ?? null, error: p.failed_error ?? null, updatedAt: Number(BigInt(p.last_updated_at)) };
    } catch (e) { if (/not found|not exist/i.test((e as Error).message)) return null; throw e; }
  },
  phoneOnline,
  async phoneNewInvoice(node, a) {
    const r = await rpc(node).newHoldInvoice({ amount: a.amount, hash: a.hash, currency, expirySec: 3600, finalExpiryDeltaMs: a.finalExpiryDeltaMs, description: a.description });
    return r.invoice_address;
  },
  async phoneInvoiceStatus(node, h) {
    try { const r = await rpc(node).getInvoice(h); return { status: r.status, invoice: r.invoice_address }; }
    catch (e) { if (/not found/i.test((e as Error).message)) return null; throw e; }
  },
  async phoneSettle(node, h, p) { await rpc(node).settleInvoice(h, p); },
  async phoneCancel(node, h) { await rpc(node).cancelInvoice(h); },
  fault: faultOn,
  emit(d, kind) { bus.emit({ type: "delivery", kind, id: d.id, phoneId: d.phoneId, state: d.state, at: Date.now() }); },
};
