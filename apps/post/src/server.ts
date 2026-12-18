// The Restante post office API. Public JSON over node:http, next to the Fiber nodes it drives.
// Node RPC ports stay on 127.0.0.1; only this API is reachable from outside.
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { randomBytes, createHash } from "node:crypto";
import { feeFor, ckbToShannons, shannonsToCkb, isHash32, type Hex } from "@restante/fiber";
import { Relay, planLeg1, failBackAt, FINAL, MIN, HOUR, DAY, transition, type Delivery } from "@restante/relay";
import { db, getMeta, setMeta, saveDelivery, getDelivery, activeDeliveries, deliveriesFor, recentDeliveries, backup } from "./db.ts";
import { io, rpc, post, currency, phoneLink, dialPhone, forgetOnline, faultOn, pubkeyOf } from "./io.ts";
import { topology, startNode, stopNode, waitRpc, rpcAlive, sleep, ROOT } from "./nodes.ts";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { bus } from "./bus.ts";

const PORT = Number(process.env.PORT ?? process.env.POST_PORT ?? 8790);
const HOST = process.env.HOST ?? "127.0.0.1";
const FEE_BPS = Number(process.env.RESTANTE_FEE_BPS ?? 50);
const DAILY_CAP = ckbToShannons(process.env.RESTANTE_DAILY_CAP_CKB ?? "2000");
const MAX_HELD_PER_PHONE = 110;
const ADMIN = process.env.RESTANTE_ADMIN_TOKEN ?? (existsSync(join(ROOT, ".secrets/admin")) ? readFileSync(join(ROOT, ".secrets/admin"), "utf8").trim() : "");
const PHONE_NODES = topology.nodes.filter((n) => n.role === "phone").map((n) => n.name);
const SENDERS = topology.nodes.filter((n) => n.role === "sender").map((n) => n.name);
const LABELS: Record<string, string> = { mama: "Mama", guest1: "Guest phone 1", guest2: "Guest phone 2", guest3: "Guest phone 3" };

export const relay = new Relay(io);
const lastError = new Map<string, string>();

// ---------- helpers ----------
type Json = Record<string, unknown> | unknown[];
function send(res: ServerResponse, code: number, body: Json | string) {
  res.writeHead(code, { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" });
  res.end(typeof body === "string" ? body : JSON.stringify(body, (_k, v) => (typeof v === "bigint" ? v.toString() : v)));
}
class HttpError extends Error { constructor(public code: number, message: string) { super(message); } }
async function readJson(req: IncomingMessage): Promise<Record<string, unknown>> {
  let s = "";
  for await (const c of req) { s += c; if (s.length > 64_000) throw new HttpError(413, "body too large"); }
  if (!s) return {};
  try { return JSON.parse(s); } catch { throw new HttpError(400, "invalid JSON"); }
}
const clientIp = (req: IncomingMessage) =>
  (String(req.headers["cf-connecting-ip"] ?? "").trim() || String(req.headers["x-forwarded-for"] ?? "").split(",")[0].trim() || req.socket.remoteAddress || "?");
const buckets = new Map<string, { n: number; reset: number }>();
function limit(req: IncomingMessage, key: string, max: number) {
  const ip = clientIp(req);
  if (!req.headers["x-forwarded-for"] && !req.headers["cf-connecting-ip"] && /^(::1|127\.|::ffff:127\.)/.test(ip)) return; // the host's own scripts
  const k = `${ip}:${key}`; const now = Date.now();
  const b = buckets.get(k);
  if (!b || b.reset < now) { buckets.set(k, { n: 1, reset: now + 60_000 }); return; }
  if (++b.n > max) throw new HttpError(429, "slow down: too many requests from this address");
}
const isAdmin = (req: IncomingMessage) => !!ADMIN && req.headers["x-restante-admin"] === ADMIN;

function publicDelivery(d: Delivery) {
  const succeeded = d.state === "Succeeded";
  const delivered = d.timeline.find((t) => t.state === "Succeeded")?.at ?? null;
  return {
    id: d.id, hash: d.hash, phoneId: d.phoneId, phone: LABELS[d.phoneNode] ?? d.phoneNode, phoneNode: d.phoneNode, sender: d.sender,
    amountCkb: shannonsToCkb(d.amount), feeCkb: shannonsToCkb(d.fee), feeCharged: succeeded,
    state: d.state, reason: d.reason ?? null, waitMs: d.waitMs, waitUntil: d.waitUntil,
    returnAt: d.returnAt ?? null, lastDispatchAt: d.lastDispatchAt ?? null, boundBy: d.boundBy ?? null,
    leg1TlcExpiry: d.leg1TlcExpiry ?? null, failBackAt: d.leg1TlcExpiry ? failBackAt(d.leg1TlcExpiry) : null,
    leg1Invoice: d.state === "Addressed" ? d.leg1Invoice : null,
    createdAt: d.createdAt, wokeAt: d.wokeAt ?? null, deliveredAt: delivered,
    wakeToLandedMs: delivered && d.wokeAt ? delivered - d.wokeAt : null,
    preimage: succeeded ? d.preimage : null, timeline: d.timeline, lastError: lastError.get(d.id) ?? null,
  };
}

// ---------- phones ----------
interface PhoneRow { id: string; node: string; label: string | null; created_at: number; last_seen: number | null }
const getPhone = (id: string) => db.prepare("SELECT * FROM phones WHERE id = ?").get(id) as unknown as PhoneRow | undefined;
const powerKey = (node: string) => `power:${node}`;
export const wantsOn = (node: string) => (getMeta(powerKey(node)) ?? (node === "mama" ? "off" : "on")) === "on";

function pickPhoneNode(prefer?: string): string {
  if (prefer && PHONE_NODES.includes(prefer)) return prefer;
  // the guest phone with the fewest waiting deliveries, least recently handed out
  const busy = (node: string) => (db.prepare("SELECT COUNT(*) c FROM deliveries WHERE phone_node = ? AND state NOT IN ('Succeeded','Failed')").get(node) as { c: number }).c;
  const lastHanded = (node: string) => Number(getMeta(`handed:${node}`) ?? 0);
  const guests = PHONE_NODES.filter((n) => n !== "mama").sort((a, b) => busy(a) - busy(b) || lastHanded(a) - lastHanded(b));
  return guests[0] ?? "mama";
}

const powerOps = new Map<string, Promise<void>>();
async function setPower(node: string, on: boolean) {
  if (powerOps.has(node)) return powerOps.get(node);
  const label = LABELS[node] ?? node;
  const say = (step: string, extra: Record<string, unknown> = {}) => bus.emit({ type: "power", node, on, step, at: Date.now(), ...extra });
  const op = (async () => {
    setMeta(powerKey(node), on ? "on" : "off");
    forgetOnline(node);
    if (!on) {
      say(`Switching off ${label}'s phone`);
      await stopNode(node);
      forgetOnline(node);
      say("Phone off. Payments will wait.", { done: true });
      return;
    }
    const t0 = Date.now();
    say(`Waking ${label}'s node`);
    await startNode(node);
    if (!(await waitRpc(node, 60_000))) { say("The node did not answer", { error: true, done: true }); return; }
    say("Node answering", { ms: Date.now() - t0 });
    await dialPhone(node);
    for (let i = 0; i < 120; i++) {
      forgetOnline(node);
      const l = await phoneLink(node);
      if (l.ready) { say("Channel ready", { ms: Date.now() - t0 }); break; }
      if (i % 10 === 9) await dialPhone(node);
      await sleep(500);
    }
    const waiting = activeDeliveries().filter((d) => d.phoneNode === node);
    say(waiting.length ? `Post office sending ${waiting.length} waiting payment${waiting.length > 1 ? "s" : ""}` : "Phone on. Nothing waiting.", { ms: Date.now() - t0, done: !waiting.length });
    await Promise.all(waiting.map((d) => stepSafe(d)));
  })().finally(() => powerOps.delete(node));
  powerOps.set(node, op);
  return op;
}

// ---------- the clerk's loop ----------
async function stepSafe(d: Delivery): Promise<Delivery> {
  try {
    const fresh = getDelivery(d.id) ?? d;
    const out = await relay.step(fresh);
    lastError.delete(d.id);
    return out;
  } catch (e) {
    lastError.set(d.id, (e as Error).message.slice(0, 300));
    return d;
  }
}
// Each open delivery is stepped on its own, so one slow Fiber call (a leg 2 waiting on a phone that just went
// dark can take up to two minutes) never holds up the others. The relay's per-hash lock keeps each one serial.
const stepping = new Set<string>();
async function tick() {
  const jobs: Promise<unknown>[] = [];
  for (const d of activeDeliveries()) {
    if (stepping.has(d.id)) continue;
    stepping.add(d.id);
    jobs.push(stepSafe(d).finally(() => stepping.delete(d.id)));
  }
  await Promise.allSettled(jobs);
}

// ---------- deliveries ----------
const WAITS: Record<string, number> = { "3m": 3 * MIN, "10m": 10 * MIN, "1h": HOUR, "1d": DAY, "3d": 3 * DAY, "7d": 7 * DAY };
function sentToday(): bigint {
  const start = new Date(); start.setUTCHours(0, 0, 0, 0);
  const r = db.prepare("SELECT amount_shannons a FROM deliveries WHERE created_at >= ? AND sender != 'external'").all(start.getTime()) as { a: string }[];
  return r.reduce((s, x) => s + BigInt(x.a), 0n);
}

async function createDelivery(body: Record<string, unknown>, admin: boolean): Promise<Delivery> {
  const phone = getPhone(String(body.phoneId ?? ""));
  if (!phone) throw new HttpError(404, "no such phone");
  const from = String(body.from ?? "ifeoma");
  if (from !== "external" && !SENDERS.includes(from)) throw new HttpError(400, "from must be ifeoma, sender2 or external");
  const amountCkb = String(body.amountCkb ?? "1");
  const amount = ckbToShannons(amountCkb);
  if (amount < ckbToShannons("1") || amount > ckbToShannons(admin ? "500" : "50")) throw new HttpError(400, "amount must be between 1 and 50 CKB");
  let waitMs = WAITS[String(body.wait ?? "1d")];
  if (body.waitMinutes !== undefined) waitMs = Math.round(Number(body.waitMinutes) * MIN);
  if (!waitMs || waitMs < (admin ? MIN : 3 * MIN) || waitMs > 7 * DAY) throw new HttpError(400, "wait must be 3m, 10m, 1h, 1d, 3d or 7d");
  if (from !== "external" && sentToday() + amount > DAILY_CAP) throw new HttpError(429, "today's demo allowance is used up; try tomorrow");
  // Admission control: Fiber allows 125 in-flight TLCs per channel direction; stop well before it.
  const waiting = activeDeliveries().filter((x) => x.phoneNode === phone.node);
  if (waiting.length >= MAX_HELD_PER_PHONE) throw new HttpError(503, "this phone already has too many payments waiting; try again after some land or return");
  // Liquidity: the post office must be able to carry everything waiting for this phone.
  const link = await phoneLink(phone.node);
  const owed = waiting.reduce((s, x) => s + x.amount, 0n) + amount;
  if (link.outboundCkb !== null && ckbToShannons(String(Math.floor(Number(link.outboundCkb)))) < owed)
    throw new HttpError(503, "the post office cannot carry that much to this phone right now; try a smaller amount");

  // Next unused receive slot of this phone (a hash whose secret only the phone holds).
  const slot = db.prepare("SELECT hash FROM slots WHERE phone_id = ? AND used = 0 ORDER BY created_at LIMIT 1").get(phone.id) as { hash: Hex } | undefined;
  if (!slot) throw new HttpError(409, "this phone has no free receive slots; open the phone page to make more");
  const claimed = db.prepare("UPDATE slots SET used = 1 WHERE hash = ? AND used = 0").run(slot.hash);
  if (Number(claimed.changes) !== 1) throw new HttpError(409, "slot taken; try again");

  const now = Date.now();
  const fee = feeFor(amount, FEE_BPS);
  const plan = planLeg1(waitMs);
  let d: Delivery = {
    id: "d_" + randomBytes(6).toString("hex"), hash: slot.hash, phoneId: phone.id, phoneNode: phone.node, sender: from,
    amount, fee, waitMs, waitUntil: now + waitMs, state: "Addressed", pendingAction: "leg1-invoice",
    createdAt: now, updatedAt: now, timeline: [{ state: "Addressed", at: now, note: `${shannonsToCkb(amount)} CKB for ${LABELS[phone.node] ?? phone.node}; wait up to ${Math.round(waitMs / MIN)} min` }],
  };
  saveDelivery(d, typeof body.tag === "string" ? body.tag.slice(0, 40) : null); // intent first
  try {
    const inv = await post.newHoldInvoice({
      amount: amount + fee, hash: slot.hash, currency, expirySec: 1800, finalExpiryDeltaMs: plan.finalExpiryDeltaMs,
      description: `Restante delivery ${d.id}`,
    });
    d = { ...d, leg1Invoice: inv.invoice_address, pendingAction: from === "external" ? null : "leg1-pay", updatedAt: Date.now() };
    saveDelivery(d);
  } catch (e) {
    d = transition(d, "Failed", Date.now(), { reason: "permanent", pendingAction: null }, `post office could not address it: ${(e as Error).message.slice(0, 120)}`);
    saveDelivery(d);
    throw new HttpError(502, (e as Error).message);
  }
  bus.emit({ type: "delivery", kind: "addressed", id: d.id, phoneId: d.phoneId, state: d.state, at: Date.now() });
  if (from !== "external") {
    try {
      await rpc(from).sendPayment({ invoice: d.leg1Invoice!, finalTlcExpiryDeltaMs: plan.finalTlcExpiryDeltaMs, tlcExpiryLimitMs: plan.tlcExpiryLimitMs, timeoutSec: 120 });
      d = { ...d, pendingAction: null, updatedAt: Date.now() };
      saveDelivery(d);
    } catch (e) {
      lastError.set(d.id, (e as Error).message.slice(0, 300));
      await post.cancelInvoice(d.hash).catch(() => undefined);
      d = transition(d, "Failed", Date.now(), { reason: "unpaid", pendingAction: null }, `sender could not pay: ${(e as Error).message.slice(0, 120)}`);
      saveDelivery(d);
      throw new HttpError(502, `sender could not pay: ${(e as Error).message}`);
    }
    // Watch it reach the post office (usually under a second).
    for (let i = 0; i < 30 && d.state === "Addressed"; i++) { await sleep(300); d = await stepSafe(d); }
  }
  return d;
}

// ---------- stats ----------
function pct(xs: number[], p: number) {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.floor((p / 100) * s.length))];
}
function stats() {
  const rows = db.prepare("SELECT state, reason, COUNT(*) c FROM deliveries GROUP BY state, reason").all() as { state: string; reason: string | null; c: number }[];
  const count = (f: (r: { state: string; reason: string | null }) => boolean) => rows.filter(f).reduce((s, r) => s + r.c, 0);
  const landed = recentDeliveries(5000).filter((d) => d.state === "Succeeded");
  const w2l = landed.map((d) => { const t = d.timeline.find((x) => x.state === "Succeeded")?.at; return t && d.wokeAt ? t - d.wokeAt : null; }).filter((x): x is number => x !== null);
  const calls = db.prepare("SELECT method, COUNT(*) c, SUM(ok) ok FROM fiber_calls GROUP BY method ORDER BY c DESC").all() as { method: string; c: number; ok: number }[];
  const late = landed.filter((d) => { const t = d.timeline.find((x) => x.state === "Succeeded")?.at ?? 0; return d.returnAt && t > d.returnAt + 79 * MIN; }).length;
  const stuck = db.prepare("SELECT COUNT(*) c FROM deliveries WHERE state = 'SettlingUpstream' AND updated_at < ?").get(Date.now() - HOUR) as { c: number };
  const last = recentDeliveries(1)[0];
  const lastDelivered = landed[0];
  return {
    since: Number(getMeta("launched_at")), network: topology.network,
    deliveries: count(() => true), delivered: count((r) => r.state === "Succeeded"),
    returned: count((r) => r.state === "Failed" && ["clock", "recall", "late"].includes(r.reason ?? "")),
    returnedByClock: count((r) => r.state === "Failed" && r.reason === "clock"),
    recalled: count((r) => r.state === "Failed" && r.reason === "recall"),
    refusedLate: count((r) => r.state === "Failed" && r.reason === "late"),
    unpaid: count((r) => r.state === "Failed" && (r.reason === "unpaid" || r.reason === "permanent")),
    waiting: count((r) => !FINAL.includes(r.state as never)),
    lost: stuck.c + count((r) => r.state === "Failed" && r.reason === "permanent"),
    deliveredLate: late,
    wakeToLandedMs: { p50: pct(w2l, 50), p95: pct(w2l, 95), n: w2l.length },
    fiberCalls: { total: calls.reduce((s, x) => s + x.c, 0), byMethod: calls },
    last: last ? publicDelivery(last) : null,
    lastDelivered: lastDelivered ? publicDelivery(lastDelivered) : null,
    feeBps: FEE_BPS,
  };
}

async function health() {
  const nodes = await Promise.all(topology.nodes.map(async (n) => {
    const up = await rpcAlive(n.name, 1500);
    let info: Record<string, unknown> = {};
    if (up) {
      try {
        const i = await rpc(n.name).nodeInfo();
        info = { version: i.version, pubkey: i.pubkey, channels: Number(i.channel_count), peers: Number(i.peers_count) };
      } catch { /* ignore */ }
    }
    return { name: n.name, role: n.role, up, wantsOn: n.role === "phone" ? wantsOn(n.name) : true, ...info };
  }));
  const phones = Object.fromEntries(await Promise.all(PHONE_NODES.map(async (p) => [p, await phoneLink(p)] as const)));
  return { ok: nodes.find((n) => n.name === "post")?.up ?? false, at: Date.now(), network: topology.network, nodes, phones, fault: process.env.RESTANTE_FAULT || null };
}

// ---------- routes ----------
async function route(req: IncomingMessage, res: ServerResponse) {
  const url = new URL(req.url ?? "/", "http://x");
  const p = url.pathname.replace(/\/+$/, "") || "/";
  const m = (re: RegExp) => p.match(re);
  const method = req.method ?? "GET";
  limit(req, method === "GET" ? "get" : "post", method === "GET" ? 900 : 90);

  if (method === "GET" && (p === "/" || p === "/health")) return send(res, 200, await health());
  if (method === "GET" && p === "/stats") return send(res, 200, stats());

  if (method === "POST" && p === "/phones") {
    const b = await readJson(req);
    const hashes = Array.isArray(b.hash_list) ? b.hash_list : Array.isArray(b.hashes) ? b.hashes : [];
    if (!hashes.length || hashes.length > 20 || !hashes.every(isHash32)) throw new HttpError(400, "hash_list must be 1 to 20 32-byte hex hashes (never secrets)");
    const node = pickPhoneNode(typeof b.prefer === "string" ? b.prefer : undefined);
    const id = "p_" + randomBytes(6).toString("hex");
    const now = Date.now();
    db.prepare("INSERT INTO phones(id, node, label, created_at, last_seen) VALUES(?,?,?,?,?)").run(id, node, String(b.label ?? LABELS[node] ?? node).slice(0, 40), now, now);
    const ins = db.prepare("INSERT OR IGNORE INTO slots(hash, phone_id, used, created_at) VALUES(?,?,0,?)");
    let added = 0;
    for (const [i, h] of (hashes as string[]).entries()) added += Number(ins.run(h.toLowerCase(), id, now + i).changes);
    setMeta(`handed:${node}`, String(now));
    return send(res, 201, { id, node, label: LABELS[node] ?? node, slots: added });
  }
  let mm = m(/^\/phones\/([\w-]+)$/);
  if (method === "GET" && mm) {
    const ph = getPhone(mm[1]);
    if (!ph) throw new HttpError(404, "no such phone");
    db.prepare("UPDATE phones SET last_seen = ? WHERE id = ?").run(Date.now(), ph.id);
    const link = await phoneLink(ph.node);
    const free = (db.prepare("SELECT COUNT(*) c FROM slots WHERE phone_id = ? AND used = 0").get(ph.id) as { c: number }).c;
    return send(res, 200, { id: ph.id, node: ph.node, label: LABELS[ph.node] ?? ph.label, on: wantsOn(ph.node) || link.process, online: link.ready, wantsOn: wantsOn(ph.node), link, slotsLeft: free, powering: powerOps.has(ph.node) });
  }
  if (method === "POST" && (mm = m(/^\/phones\/([\w-]+)\/slots$/))) {
    const ph = getPhone(mm[1]); if (!ph) throw new HttpError(404, "no such phone");
    const b = await readJson(req);
    const hashes = Array.isArray(b.hash_list) ? b.hash_list : [];
    if (!hashes.length || hashes.length > 20 || !hashes.every(isHash32)) throw new HttpError(400, "hash_list must be 1 to 20 hashes");
    const ins = db.prepare("INSERT OR IGNORE INTO slots(hash, phone_id, used, created_at) VALUES(?,?,0,?)");
    let added = 0; const now = Date.now();
    for (const [i, h] of (hashes as string[]).entries()) added += Number(ins.run(h.toLowerCase(), ph.id, now + i).changes);
    return send(res, 201, { added });
  }
  if (method === "POST" && (mm = m(/^\/phones\/([\w-]+)\/power$/))) {
    limit(req, "power", 20);
    const ph = getPhone(mm[1]); if (!ph) throw new HttpError(404, "no such phone");
    const b = await readJson(req);
    const on = Boolean(b.on);
    void setPower(ph.node, on);
    return send(res, 202, { node: ph.node, on, since: bus.last });
  }

  if (method === "POST" && p === "/deliveries") {
    limit(req, "send", 12);
    const d = await createDelivery(await readJson(req), isAdmin(req));
    // Only whoever sent it can recall it: the recall key is shown once, here, and stored only as a hash.
    const recallKey = randomBytes(16).toString("hex");
    setMeta(`recall:${d.id}`, createHash("sha256").update(recallKey).digest("hex"));
    return send(res, 201, { ...publicDelivery(d), recallKey });
  }
  if (method === "GET" && p === "/deliveries") {
    const phone = url.searchParams.get("phone");
    const list = phone ? deliveriesFor(phone) : recentDeliveries(Number(url.searchParams.get("limit") ?? 30), url.searchParams.get("tag") ?? undefined);
    return send(res, 200, list.map(publicDelivery));
  }
  if (method === "GET" && (mm = m(/^\/deliveries\/([\w-]+)$/))) {
    const d = getDelivery(mm[1]); if (!d) throw new HttpError(404, "no such delivery");
    return send(res, 200, publicDelivery(d));
  }
  if (method === "POST" && (mm = m(/^\/deliveries\/([\w-]+)\/recall$/))) {
    const d = getDelivery(mm[1]); if (!d) throw new HttpError(404, "no such delivery");
    const b = await readJson(req);
    const want = getMeta(`recall:${d.id}`);
    const ok = isAdmin(req) || (!!want && typeof b.recallKey === "string" && createHash("sha256").update(b.recallKey).digest("hex") === want);
    if (!ok) throw new HttpError(403, "only the sender can recall this payment");
    try { return send(res, 200, publicDelivery(await relay.recall(d))); } catch (e) { throw new HttpError(409, (e as Error).message); }
  }
  if (method === "POST" && (mm = m(/^\/deliveries\/([\w-]+)\/release$/))) {
    const d = getDelivery(mm[1]); if (!d) throw new HttpError(404, "no such delivery");
    const b = await readJson(req);
    if (!isHash32(b.preimage)) throw new HttpError(400, "preimage must be 32 bytes of hex");
    try {
      let out = await relay.release(d, b.preimage as Hex);
      for (let i = 0; i < 20 && !FINAL.includes(out.state); i++) { await sleep(250); out = await stepSafe(out); }
      return send(res, 200, publicDelivery(out));
    } catch (e) { throw new HttpError(409, (e as Error).message); }
  }
  if (method === "GET" && (mm = m(/^\/verify\/([\w-]+)$/))) {
    const d = getDelivery(mm[1]); if (!d) throw new HttpError(404, "no such delivery");
    const pd = publicDelivery(d);
    return send(res, 200, { id: pd.id, hash: pd.hash, state: pd.state, reason: pd.reason, preimage: pd.preimage, leg1TlcExpiry: pd.leg1TlcExpiry,
      waitUntil: pd.waitUntil, returnAt: pd.returnAt, lastDispatchAt: pd.lastDispatchAt, deliveredAt: pd.deliveredAt, boundBy: pd.boundBy });
  }
  if (method === "GET" && p === "/events") {
    const since = Number(url.searchParams.get("since") ?? bus.last);
    const phone = url.searchParams.get("phone");
    const node = phone ? getPhone(phone)?.node : undefined;
    const filter = (e: { type: string; phoneId?: unknown; node?: unknown }) => !phone || e.phoneId === phone || e.node === node;
    if (url.searchParams.get("format") === "json") return send(res, 200, { last: bus.last, events: bus.since(since, filter as never) });
    res.writeHead(200, { "content-type": "text/event-stream", "cache-control": "no-store", connection: "keep-alive", "x-accel-buffering": "no" });
    const write = (e: object) => res.write(`data: ${JSON.stringify(e)}\n\n`);
    for (const e of bus.since(since, filter as never)) write(e);
    const off = bus.subscribe((e) => { if (filter(e as never)) write(e); });
    const hb = setInterval(() => res.write(": hb\n\n"), 15_000);
    req.on("close", () => { off(); clearInterval(hb); });
    return;
  }
  if (method === "GET" && p === "/channels") {
    const pk = await Promise.all(topology.nodes.map(async (n) => [n.name, await pubkeyOf(n.name).catch(() => null)] as const));
    const names = Object.fromEntries(pk.filter(([, k]) => k).map(([n, k]) => [k, n]));
    const chs = (await post.listChannels()).channels.map((c) => ({
      peer: names[c.pubkey] ?? c.pubkey.slice(0, 12), state: c.state.state_name, localCkb: shannonsToCkb(BigInt(c.local_balance)),
      remoteCkb: shannonsToCkb(BigInt(c.remote_balance)), tlcExpiryDeltaMs: Number(BigInt(c.tlc_expiry_delta)),
      pendingTlcs: c.pending_tlcs.map((t) => ({ hash: t.payment_hash, amountCkb: shannonsToCkb(BigInt(t.amount)), expiry: Number(BigInt(t.expiry)), status: t.status })),
      outpoint: c.channel_outpoint,
    }));
    return send(res, 200, { at: Date.now(), channels: chs });
  }
  throw new HttpError(404, "not found");
}

// ---------- boot ----------
async function boot() {
  for (const n of topology.nodes) {
    if (n.role === "phone" && !wantsOn(n.name)) { await stopNode(n.name).catch(() => undefined); continue; }
    await startNode(n.name).catch((e) => console.error("start", n.name, e.message));
  }
  for (const n of topology.nodes) if (n.role !== "phone" || wantsOn(n.name)) await waitRpc(n.name, 90_000);
  for (const p of PHONE_NODES) if (wantsOn(p)) await dialPhone(p);
  console.log(`[post] nodes ready; ${activeDeliveries().length} deliveries to reconcile`);
  await tick(); // reconcile every non-final record with the node before taking new work
}

const server = createServer(async (req, res) => {
  res.setHeader("access-control-allow-origin", "*");
  res.setHeader("access-control-allow-headers", "content-type, x-restante-admin");
  res.setHeader("access-control-allow-methods", "GET, POST, OPTIONS");
  if (req.method === "OPTIONS") { res.writeHead(204); return res.end(); }
  try { await route(req, res); } catch (e) {
    const code = e instanceof HttpError ? e.code : 500;
    if (code === 500) console.error(e);
    if (!res.headersSent) send(res, code, { error: (e as Error).message });
  }
});

if (process.env.RESTANTE_NO_LISTEN !== "1") {
  server.listen(PORT, HOST, () => console.log(`[post] API on http://${HOST}:${PORT}`));
  boot().catch((e) => console.error("[post] boot", e));
  setInterval(() => void tick(), Number(process.env.TICK_MS ?? 3000));
  setInterval(() => backup(), 30 * 60_000);
  if (faultOn("kill-post")) setTimeout(() => { console.error("[fault] kill-post: exiting"); process.exit(1); }, 45_000);
}
