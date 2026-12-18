// Durable state on node:sqlite. Deliveries, their timelines, phones and their receive slots, and every
// Fiber RPC call the post office makes (the fiber_calls counter behind /stats).
import { DatabaseSync } from "node:sqlite";
import { mkdirSync, copyFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import type { Delivery, TimelineEntry } from "@restante/relay";
import { ROOT } from "./nodes.ts";

export const DB_PATH = process.env.RESTANTE_DB ?? join(ROOT, "apps/post/data/restante.db");
mkdirSync(dirname(DB_PATH), { recursive: true });
export const db = new DatabaseSync(DB_PATH);
db.exec(`
PRAGMA journal_mode = WAL;
PRAGMA synchronous = FULL;
CREATE TABLE IF NOT EXISTS phones(id TEXT PRIMARY KEY, node TEXT NOT NULL, label TEXT, created_at INTEGER, last_seen INTEGER);
CREATE TABLE IF NOT EXISTS slots(hash TEXT PRIMARY KEY, phone_id TEXT NOT NULL, used INTEGER DEFAULT 0, created_at INTEGER);
CREATE TABLE IF NOT EXISTS deliveries(id TEXT PRIMARY KEY, hash TEXT UNIQUE NOT NULL, phone_id TEXT, phone_node TEXT, sender TEXT,
  amount_shannons TEXT, fee_shannons TEXT, wait_ms INTEGER, wait_until INTEGER, state TEXT, pending_action TEXT,
  leg1_invoice TEXT, leg1_tlc_expiry INTEGER, return_at INTEGER, last_dispatch_at INTEGER, bound_by TEXT,
  leg2_invoice TEXT, leg2_dispatched_at INTEGER, leg2_deadline INTEGER, preimage TEXT, reason TEXT,
  recall_requested INTEGER DEFAULT 0, woke_at INTEGER, tag TEXT, created_at INTEGER, updated_at INTEGER);
CREATE INDEX IF NOT EXISTS deliveries_state ON deliveries(state);
CREATE INDEX IF NOT EXISTS deliveries_phone ON deliveries(phone_id);
CREATE TABLE IF NOT EXISTS timeline(delivery_id TEXT, seq INTEGER, state TEXT, at INTEGER, note TEXT, PRIMARY KEY(delivery_id, seq));
CREATE TABLE IF NOT EXISTS fiber_calls(node TEXT, method TEXT, ok INTEGER, ms REAL, at INTEGER);
CREATE TABLE IF NOT EXISTS meta(k TEXT PRIMARY KEY, v TEXT);
`);
if (!getMeta("launched_at")) setMeta("launched_at", String(Date.now()));

export function getMeta(k: string): string | null {
  const r = db.prepare("SELECT v FROM meta WHERE k = ?").get(k) as { v: string } | undefined;
  return r?.v ?? null;
}
export function setMeta(k: string, v: string) {
  db.prepare("INSERT INTO meta(k, v) VALUES(?, ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v").run(k, v);
}

const logCall = db.prepare("INSERT INTO fiber_calls(node, method, ok, ms, at) VALUES(?, ?, ?, ?, ?)");
export function recordCall(e: { node: string; method: string; ok: boolean; ms: number }) {
  logCall.run(e.node, e.method, e.ok ? 1 : 0, Math.round(e.ms * 10) / 10, Date.now());
}

type Row = Record<string, string | number | null>;
const n = (v: unknown) => (v === null || v === undefined ? null : Number(v));

export function rowToDelivery(r: Row): Delivery {
  const tl = db.prepare("SELECT state, at, note FROM timeline WHERE delivery_id = ? ORDER BY seq").all(r.id as string) as Row[];
  return {
    id: r.id as string, hash: r.hash as `0x${string}`, phoneId: r.phone_id as string, phoneNode: r.phone_node as string,
    sender: r.sender as string, amount: BigInt(r.amount_shannons as string), fee: BigInt(r.fee_shannons as string),
    waitMs: Number(r.wait_ms), waitUntil: Number(r.wait_until), state: r.state as Delivery["state"],
    pendingAction: (r.pending_action as string) ?? null, leg1Invoice: (r.leg1_invoice as string) ?? null,
    leg1TlcExpiry: n(r.leg1_tlc_expiry), returnAt: n(r.return_at), lastDispatchAt: n(r.last_dispatch_at),
    boundBy: (r.bound_by as Delivery["boundBy"]) ?? null, leg2Invoice: (r.leg2_invoice as string) ?? null,
    leg2DispatchedAt: n(r.leg2_dispatched_at), leg2Deadline: n(r.leg2_deadline),
    preimage: (r.preimage as `0x${string}`) ?? null, reason: (r.reason as Delivery["reason"]) ?? null,
    recallRequested: !!r.recall_requested, wokeAt: n(r.woke_at), createdAt: Number(r.created_at), updatedAt: Number(r.updated_at),
    timeline: tl.map((t) => ({ state: t.state as string, at: Number(t.at), ...(t.note ? { note: t.note as string } : {}) })) as TimelineEntry[],
  };
}

const upsert = db.prepare(`INSERT INTO deliveries(id, hash, phone_id, phone_node, sender, amount_shannons, fee_shannons, wait_ms, wait_until,
  state, pending_action, leg1_invoice, leg1_tlc_expiry, return_at, last_dispatch_at, bound_by, leg2_invoice, leg2_dispatched_at,
  leg2_deadline, preimage, reason, recall_requested, woke_at, tag, created_at, updated_at)
  VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)
  ON CONFLICT(id) DO UPDATE SET state=excluded.state, pending_action=excluded.pending_action, leg1_invoice=excluded.leg1_invoice,
  leg1_tlc_expiry=excluded.leg1_tlc_expiry, return_at=excluded.return_at, last_dispatch_at=excluded.last_dispatch_at,
  bound_by=excluded.bound_by, leg2_invoice=excluded.leg2_invoice, leg2_dispatched_at=excluded.leg2_dispatched_at,
  leg2_deadline=excluded.leg2_deadline, preimage=excluded.preimage, reason=excluded.reason,
  recall_requested=excluded.recall_requested, woke_at=excluded.woke_at, updated_at=excluded.updated_at`);
const insTl = db.prepare("INSERT OR IGNORE INTO timeline(delivery_id, seq, state, at, note) VALUES(?,?,?,?,?)");

export function saveDelivery(d: Delivery, tag: string | null = null) {
  db.exec("BEGIN IMMEDIATE");
  try {
    upsert.run(d.id, d.hash, d.phoneId, d.phoneNode, d.sender, d.amount.toString(), d.fee.toString(), d.waitMs, d.waitUntil,
      d.state, d.pendingAction ?? null, d.leg1Invoice ?? null, d.leg1TlcExpiry ?? null, d.returnAt ?? null, d.lastDispatchAt ?? null,
      d.boundBy ?? null, d.leg2Invoice ?? null, d.leg2DispatchedAt ?? null, d.leg2Deadline ?? null, d.preimage ?? null,
      d.reason ?? null, d.recallRequested ? 1 : 0, d.wokeAt ?? null, tag, d.createdAt, d.updatedAt);
    d.timeline.forEach((t, i) => insTl.run(d.id, i, t.state, t.at, t.note ?? null));
    db.exec("COMMIT");
  } catch (e) { db.exec("ROLLBACK"); throw e; }
}

export function getDelivery(id: string): Delivery | null {
  const r = db.prepare("SELECT * FROM deliveries WHERE id = ? OR hash = ?").get(id, id) as Row | undefined;
  return r ? rowToDelivery(r) : null;
}
export function activeDeliveries(): Delivery[] {
  return (db.prepare("SELECT * FROM deliveries WHERE state NOT IN ('Succeeded','Failed') ORDER BY created_at").all() as Row[]).map(rowToDelivery);
}
export function deliveriesFor(phoneId: string, limit = 50): Delivery[] {
  return (db.prepare("SELECT * FROM deliveries WHERE phone_id = ? ORDER BY created_at DESC LIMIT ?").all(phoneId, limit) as Row[]).map(rowToDelivery);
}
export function recentDeliveries(limit = 30, tag?: string): Delivery[] {
  const rows = tag
    ? db.prepare("SELECT * FROM deliveries WHERE tag = ? ORDER BY created_at DESC LIMIT ?").all(tag, limit)
    : db.prepare("SELECT * FROM deliveries ORDER BY created_at DESC LIMIT ?").all(limit);
  return (rows as Row[]).map(rowToDelivery);
}

/** Nightly-style backup: a consistent copy beside the live file. */
export function backup() {
  const to = DB_PATH + ".bak";
  try { db.exec(`VACUUM INTO '${to.replace(/'/g, "''")}.tmp'`); copyFileSync(to + ".tmp", to); } catch { /* best effort */ }
  return existsSync(to);
}
