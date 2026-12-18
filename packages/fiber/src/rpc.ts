// Typed JSON-RPC client for one fnn v0.10.1 node. Every call is counted through an injected logger so the
// post office can keep a durable record of what it asked Fiber to do (the fiber_calls table).
// Method names and fields follow crates/fiber-lib/src/rpc/README.md at tag v0.10.1.
import { hex, type Hex } from "./units.ts";

export type Currency = "Fibt" | "Fibb" | "Fibd";
export type InvoiceStatus = "Open" | "Received" | "Paid" | "Cancelled" | "Expired";
export type PaymentStatus = "Created" | "Inflight" | "Success" | "Failed";

export interface NodeInfo {
  version: string;
  commit_hash: string;
  pubkey: string;
  node_name?: string | null;
  addresses: string[];
  chain_hash: Hex;
  tlc_expiry_delta: Hex;
  channel_count: Hex;
  pending_channel_count: Hex;
  peers_count: Hex;
}

export interface PendingTlc {
  id: Hex;
  amount: Hex;
  payment_hash: Hex;
  expiry: Hex;
  forwarding_channel_id?: Hex | null;
  status: unknown;
}

export interface Channel {
  channel_id: Hex;
  pubkey: string;
  is_public: boolean;
  is_acceptor: boolean;
  channel_outpoint?: Hex | null;
  state: { state_name: string; state_flags?: unknown };
  local_balance: Hex;
  remote_balance: Hex;
  offered_tlc_balance: Hex;
  received_tlc_balance: Hex;
  pending_tlcs: PendingTlc[];
  enabled: boolean;
  tlc_expiry_delta: Hex;
  created_at: Hex;
}

export interface InvoiceInfo { invoice_address: string; invoice: unknown; status: InvoiceStatus }
export interface PaymentInfo {
  payment_hash: Hex;
  payment_preimage?: Hex | null;
  status: PaymentStatus;
  created_at: Hex;
  last_updated_at: Hex;
  failed_error?: string | null;
  fee: Hex;
}

export class FiberError extends Error {
  constructor(public method: string, message: string, public code?: number, public unreachable = false) {
    super(`${method}: ${message}`);
  }
}

export type CallLog = (e: { node: string; method: string; ok: boolean; ms: number }) => void;

export class FiberRpc {
  private seq = 0;
  constructor(public readonly name: string, public readonly url: string, private log?: CallLog) {}

  async call<T>(method: string, params?: Record<string, unknown>, timeoutMs = 20_000): Promise<T> {
    const t0 = performance.now();
    let ok = false;
    try {
      let res: Response;
      try {
        res = await fetch(this.url, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ jsonrpc: "2.0", id: ++this.seq, method, params: params ? [params] : [] }),
          signal: AbortSignal.timeout(timeoutMs),
        });
      } catch (e) {
        throw new FiberError(method, `node unreachable (${(e as Error).message})`, undefined, true);
      }
      const body = (await res.json()) as { result?: T; error?: { code: number; message: string; data?: unknown } };
      if (body.error) {
        const extra = body.error.data ? ` ${typeof body.error.data === "string" ? body.error.data : JSON.stringify(body.error.data)}` : "";
        throw new FiberError(method, `${body.error.message}${extra}`, body.error.code);
      }
      ok = true;
      return body.result as T;
    } finally {
      this.log?.({ node: this.name, method, ok, ms: performance.now() - t0 });
    }
  }

  // ---- info / peers / channels ----
  nodeInfo() { return this.call<NodeInfo>("node_info"); }
  connectPeer(address: string) { return this.call<null>("connect_peer", { address, save: true }); }
  listPeers() { return this.call<{ peers: { pubkey: string; address: string }[] }>("list_peers"); }
  listChannels(pubkey?: string) {
    return this.call<{ channels: Channel[] }>("list_channels", pubkey ? { pubkey } : {});
  }
  openChannel(pubkey: string, fundingShannons: bigint) {
    return this.call<{ temporary_channel_id: Hex }>("open_channel", { pubkey, funding_amount: hex(fundingShannons), public: true });
  }

  // ---- invoices ----
  /** A hold invoice: only the hash is given, so this node can never settle it on its own. */
  newHoldInvoice(a: {
    amount: bigint; hash: Hex; currency: Currency; expirySec: number; finalExpiryDeltaMs: number; description: string;
  }) {
    return this.call<{ invoice_address: string; invoice: unknown }>("new_invoice", {
      amount: hex(a.amount),
      currency: a.currency,
      description: a.description,
      payment_hash: a.hash,
      hash_algorithm: "ckb_hash",
      expiry: hex(a.expirySec),
      final_expiry_delta: hex(a.finalExpiryDeltaMs),
    });
  }
  /** A plain invoice whose preimage the node keeps (used only for the counterfactual). */
  newPlainInvoice(a: { amount: bigint; currency: Currency; description: string; expirySec: number }) {
    return this.call<{ invoice_address: string; invoice: { data: { payment_hash: Hex } } }>("new_invoice", {
      amount: hex(a.amount), currency: a.currency, description: a.description, hash_algorithm: "ckb_hash", expiry: hex(a.expirySec),
    });
  }
  getInvoice(hash: Hex) { return this.call<InvoiceInfo>("get_invoice", { payment_hash: hash }); }
  settleInvoice(hash: Hex, preimage: Hex) {
    return this.call<null>("settle_invoice", { payment_hash: hash, payment_preimage: preimage });
  }
  cancelInvoice(hash: Hex) { return this.call<InvoiceInfo>("cancel_invoice", { payment_hash: hash }); }

  // ---- payments ----
  sendPayment(a: { invoice: string; finalTlcExpiryDeltaMs?: number; tlcExpiryLimitMs?: number; timeoutSec?: number; maxFeeShannons?: bigint }) {
    const p: Record<string, unknown> = { invoice: a.invoice };
    if (a.finalTlcExpiryDeltaMs) p.final_tlc_expiry_delta = hex(a.finalTlcExpiryDeltaMs);
    if (a.tlcExpiryLimitMs) p.tlc_expiry_limit = hex(a.tlcExpiryLimitMs);
    if (a.timeoutSec) p.timeout = hex(a.timeoutSec);
    if (a.maxFeeShannons !== undefined) p.max_fee_amount = hex(a.maxFeeShannons);
    return this.call<PaymentInfo>("send_payment", p, 60_000);
  }
  getPayment(hash: Hex) { return this.call<PaymentInfo>("get_payment", { payment_hash: hash }); }
}
