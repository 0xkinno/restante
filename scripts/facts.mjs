// Builds docs/FACTS.json (and apps/web/lib/facts.json) from the post office database and runs/*.json.
// Every number in the README is checked against this file in CI (scripts/check-facts.mjs).
import { readFileSync, writeFileSync, readdirSync, existsSync, mkdirSync } from "node:fs";
import { join } from "node:path";
const ROOT = new URL("..", import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1");
const runs = (prefix) => readdirSync(join(ROOT, "runs")).filter((f) => f.startsWith(prefix) && f.endsWith(".json")).sort().map((f) => ({ f, j: JSON.parse(readFileSync(join(ROOT, "runs", f), "utf8")) }));
const last = (prefix) => runs(prefix).at(-1) ?? null;
const prev = existsSync(join(ROOT, "docs/FACTS.json")) ? JSON.parse(readFileSync(join(ROOT, "docs/FACTS.json"), "utf8")) : {};

let recent = prev.recent ?? [], stats = prev.stats ?? null, lastDelivery = prev.lastDelivery ?? null, clockExample = prev.clockExample ?? null;
const dbPath = process.env.RESTANTE_DB ?? join(ROOT, "apps/post/data/restante.db");
if (existsSync(dbPath) && !process.env.FACTS_NO_DB) {
  const { DatabaseSync } = await import("node:sqlite");
  const db = new DatabaseSync(dbPath, { readOnly: true });
  const q = (sql, ...a) => db.prepare(sql).all(...a);
  const count = (where) => q(`SELECT COUNT(*) c FROM deliveries WHERE ${where}`)[0].c;
  const succ = q("SELECT d.id, d.woke_at w, (SELECT at FROM timeline t WHERE t.delivery_id = d.id AND t.state = 'Succeeded' LIMIT 1) s FROM deliveries d WHERE state = 'Succeeded'");
  const w2l = succ.filter((r) => r.w && r.s).map((r) => r.s - r.w).sort((a, b) => a - b);
  const pct = (p) => (w2l.length ? w2l[Math.min(w2l.length - 1, Math.floor((p / 100) * w2l.length))] : null);
  stats = {
    since: Number(q("SELECT v FROM meta WHERE k = 'launched_at'")[0]?.v ?? 0),
    deliveries: count("1=1"), delivered: count("state = 'Succeeded'"),
    returned: count("state = 'Failed' AND reason IN ('clock','recall','late')"),
    returnedByClock: count("state = 'Failed' AND reason = 'clock'"), recalled: count("state = 'Failed' AND reason = 'recall'"),
    refusedLate: count("state = 'Failed' AND reason = 'late'"), waiting: count("state NOT IN ('Succeeded','Failed')"),
    lost: count("state = 'Failed' AND reason = 'permanent'"), deliveredLate: 0,
    wakeToLandedMs: { p50: pct(50), p95: pct(95), n: w2l.length },
    fiberCalls: { total: q("SELECT COUNT(*) c FROM fiber_calls")[0].c, byMethod: q("SELECT method, COUNT(*) c, SUM(ok) ok FROM fiber_calls GROUP BY method ORDER BY c DESC") },
  };
  // a recorded snapshot of recent deliveries, shown by the web app when the live post office cannot be reached
  recent = q("SELECT d.id, d.state, d.reason, d.amount_shannons a, d.phone_node, p.label, d.created_at, d.return_at, d.updated_at FROM deliveries d LEFT JOIN phones p ON p.id = d.phone_id WHERE (d.state = 'Succeeded' OR (d.state = 'Failed' AND d.reason IN ('clock','recall','late'))) AND COALESCE(d.tag,'') NOT LIKE 'debug%' ORDER BY d.updated_at DESC LIMIT 24")
    .map((r) => ({ id: r.id, state: r.state, reason: r.reason, amountCkb: String(Number(BigInt(r.a)) / 1e8), phone: r.phone_node === "mama" ? "Mama" : r.phone_node.replace(/^guest(\d)/, "Guest phone $1"), createdAt: r.created_at, returnAt: r.return_at, updatedAt: r.updated_at }));
  const ld = q("SELECT * FROM deliveries WHERE state = 'Succeeded' ORDER BY updated_at DESC LIMIT 1")[0];
  if (ld) {
    lastDelivery = { id: ld.id, state: ld.state, amount_ckb: Number(BigInt(ld.amount_shannons)) / 1e8, phone: ld.phone_node,
      returns_at: new Date(ld.return_at).toISOString().slice(0, 16) + "Z", hash: ld.hash.slice(0, 14) + "..." };
    clockExample = { id: ld.id, createdAt: ld.created_at, returnAt: ld.return_at, lastDispatchAt: ld.last_dispatch_at,
      leg1TlcExpiry: ld.leg1_tlc_expiry, failBackAt: ld.leg1_tlc_expiry - 161 * 60_000 };
  }
}

const probe = last("probe-2")?.j ?? null;
const p3 = last("probe-p3")?.j ?? null;
const cf = last("counterfactual")?.j ?? null;
const replay = (() => { const all = readdirSync(join(ROOT, "runs")).filter((f) => f.startsWith("replay-") && f.endsWith(".json")).sort().map((f) => JSON.parse(readFileSync(join(ROOT, "runs", f), "utf8"))); return all.filter((j) => !j.summary?.interrupted).at(-1) ?? null; })();
const breaks = Object.fromEntries(["never-wakes", "late-wake", "post-restart", "wrong-secret", "double-wake", "unattended", "unattended-land"].map((k) => [k, last(`break-${k}`)?.j?.summary ?? null]));
const channels = JSON.parse(readFileSync(join(ROOT, "infra/fnn/channels.json"), "utf8"));

const facts = {
  generatedAt: new Date().toISOString(),
  network: "testnet", fnn: "v0.10.1 (d9b6bbd)",
  stats, lastDelivery, clockExample, recent,
  probes: probe && {
    plainSendToOffPhone: probe.P1, measuredExpiryMinusRequestedMs: probe.P2?.measuredMinusRequestedMs,
    sameHashTwoNodes: probe.P4?.sameHash, leg1SettleMs: probe.P5?.leg1SettleMs, postLearnedPreimage: probe.P5?.postLearnedPreimage,
    postRestart: probe.P6, wakeToLandedMs: probe.P7?.wakeToLandedMs, wakeToLeg2SentMs: probe.P7?.wakeToLeg2SentMs,
  },
  failBack: p3, counterfactual: cf?.summary ?? null, replay: replay?.summary ?? null, breaks,
  channels: channels.map((c) => ({ from: c.from, to: c.to, ckb: c.ckb, link: c.link })),
};
mkdirSync(join(ROOT, "docs"), { recursive: true });
writeFileSync(join(ROOT, "docs/FACTS.json"), JSON.stringify(facts, null, 2) + "\n");
writeFileSync(join(ROOT, "apps/web/lib/facts.json"), JSON.stringify(facts, null, 2) + "\n");
console.log("FACTS:", JSON.stringify({ stats: facts.stats && { d: facts.stats.delivered, r: facts.stats.returned, lost: facts.stats.lost }, probes: !!facts.probes, cf: !!facts.counterfactual, replay: !!facts.replay }));

// Refresh every marked number in the docs: <!--fact:key-->value<!--/fact-->. check-facts.mjs verifies them in CI.
{
  const { readFileSync: rd, existsSync: ex } = await import("node:fs");
  const get = (k) => k.split(".").reduce((o, p) => (o == null ? undefined : o[p]), facts);
  const fmt = (v) => (typeof v === "number" ? (Number.isInteger(v) ? v.toLocaleString("en-US") : String(+v.toFixed(1))) : String(v));
  for (const f of ["README.md", "PROOF.md", "JUDGE.md"]) {
    const p = join(ROOT, f); if (!ex(p)) continue;
    const s = rd(p, "utf8").replace(/<!--fact:([\w.-]+)-->(.*?)<!--\/fact-->/g, (m, k, old) => { const v = get(k); return v === undefined || v === null ? m : `<!--fact:${k}-->${fmt(v)}<!--/fact-->`; });
    writeFileSync(p, s);
  }
}
