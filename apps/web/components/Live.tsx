"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { api, subscribe, fmtCkb, fmtDur, fmtWhen, plainState, type Stats, type DeliveryView } from "@/lib/api";
import FACTS from "@/lib/facts.json";

/** /stats, live, with the last recorded totals as the first paint. */
export function useStats(intervalMs = 6000) {
  const [stats, setStats] = useState<Stats | null>(null);
  const [offline, setOffline] = useState(false);
  const [updatedAt, setUpdatedAt] = useState<number | null>(null);
  useEffect(() => {
    let alive = true;
    const load = () => api<Stats>("/stats").then((s) => { if (alive) { setStats(s); setOffline(false); setUpdatedAt(Date.now()); } }).catch(() => alive && setOffline(true));
    load();
    const t = setInterval(load, intervalMs);
    const off = subscribe({}, (e) => { if (e.type === "delivery") load(); });
    return () => { alive = false; clearInterval(t); off(); };
  }, [intervalMs]);
  // Never paint an empty dashboard: until the live post office answers, show the last recorded totals.
  return { stats: stats ?? (FACTS.stats as unknown as Stats), offline: offline || !stats, live: !!stats && !offline, updatedAt };
}

/** "updated 3 s ago", ticking every second; empty until the first live answer. */
function Ago({ at }: { at: number | null }) {
  const [, tick] = useState(0);
  useEffect(() => { const t = setInterval(() => tick((n) => n + 1), 1000); return () => clearInterval(t); }, []);
  if (!at) return null;
  const s = Math.max(0, Math.round((Date.now() - at) / 1000));
  return <>{s < 60 ? `updated ${s} s ago` : `updated ${Math.round(s / 60)} min ago`}</>;
}

/** Only payments that reached the counter belong in a pigeonhole: a send the sender's node never paid was never held. */
const held = (d: { state: string; reason: string | null }) => !(d.state === "Failed" && (d.reason === "unpaid" || d.reason === "permanent"));
type Slot = Pick<DeliveryView, "id" | "state" | "reason" | "amountCkb" | "phone" | "createdAt" | "returnAt">;
const RECORDED = (FACTS as unknown as { recent?: Slot[] }).recent ?? [];

/** The hero's code card: the last delivery record, live from the post office. */
export function LiveRecord() {
  const { stats, offline } = useStats();
  const d = stats?.last ?? null;
  const rec = d ? {
    id: d.id, state: d.state, amount_ckb: Number(d.amountCkb), phone: d.phone.toLowerCase(),
    returns_at: d.returnAt ? new Date(d.returnAt).toISOString().slice(0, 16) + "Z" : null,
    hash: d.hash.slice(0, 14) + "...", ...(d.wakeToLandedMs ? { wake_to_landed: fmtDur(d.wakeToLandedMs) } : {}),
  } : FACTS.lastDelivery;
  const json = JSON.stringify(rec, null, 2);
  return (
    <div className="card w-full max-w-[380px] overflow-hidden !rounded-[14px] !border-[#22345a] !bg-[#0B1B3A] text-[#F3EFE6]">
      <div className="flex items-center justify-between border-b px-4 py-2" style={{ borderColor: "color-mix(in oklab, var(--paper) 16%, transparent)" }}>
        <span className="mono text-[11px] tracking-[.12em] uppercase opacity-70">last delivery · /stats</span>
        <span className="mono flex items-center gap-1.5 text-[11px] tracking-[.12em] uppercase" style={{ color: offline ? "var(--brass-glow)" : "var(--fiber-glow)" }}>
          <span className="dot" aria-hidden /> {offline ? "recorded" : "live"}
        </span>
      </div>
      <pre tabIndex={0} role="region" aria-label="Last delivery record" className="mono overflow-x-auto px-4 py-3 text-[12.5px] leading-[1.6]" aria-live="polite">
        {json.split("\n").map((line, i) => {
          const m = line.match(/^(\s*)"([^"]+)":\s(.*?)(,?)$/);
          if (!m) return <div key={i} className="opacity-60">{line}</div>;
          return <div key={i}>{m[1]}<span style={{ color: "var(--fiber-glow)" }}>{m[2]}</span>: <span className="opacity-90">{m[3]}</span>{m[4]}</div>;
        })}
        <span className="caret" aria-hidden />
      </pre>
    </div>
  );
}

export function StatRow() {
  const { stats } = useStats();
  const s = stats ?? (FACTS.stats as unknown as Stats);
  const items = [
    { k: "Delivered to a phone that was off", v: s.delivered },
    { k: "Returned to the sender", v: s.returned },
    { k: "Lost", v: s.lost },
    { k: "Wake to landed (median)", v: fmtDur(s.wakeToLandedMs?.p50 ?? null) },
  ];
  return (
    <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-[14px] border rule md:grid-cols-4" style={{ background: "var(--rule)" }}>
      {items.map((it) => (
        <div key={it.k} className="p-4" style={{ background: "var(--paper)" }}>
          <dt className="label !text-[10.5px]">{it.k}</dt>
          <dd className="display mt-1 text-[34px] leading-none">{it.v}</dd>
        </div>
      ))}
    </dl>
  );
}

/** Pigeonholes: every waiting delivery is a lit slot. */
export function Pigeonholes({ compact = false }: { compact?: boolean }) {
  const [live, setLive] = useState<DeliveryView[] | null>(null);
  const { stats, live: statsLive, updatedAt } = useStats(5000);
  useEffect(() => {
    let alive = true;
    const load = () => api<DeliveryView[]>("/deliveries?limit=60").then((l) => alive && setLive(l.filter(held))).catch(() => undefined);
    load();
    const off = subscribe({}, () => load());
    const t = setInterval(load, 8000);
    return () => { alive = false; off(); clearInterval(t); };
  }, []);
  const list: Slot[] = live && live.length ? live : RECORDED;
  const recorded = !(live && live.length);
  const slots = Array.from({ length: compact ? 12 : 24 }, (_, i) => list[i] ?? null);
  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <span className="chip" style={{ borderColor: statsLive ? "color-mix(in oklab, var(--fiber) 55%, transparent)" : "color-mix(in oklab, var(--brass) 55%, transparent)" }}>
          <span className={`dot ${statsLive ? "live-dot" : ""}`} style={{ color: statsLive ? "var(--fiber)" : "var(--brass)" }} aria-hidden />
          <strong className="font-semibold">{statsLive ? "Live" : "Recorded snapshot"}</strong>
          {statsLive && <span className="text-ink-2">· {stats.waiting} waiting · <Ago at={updatedAt} /></span>}
        </span>
        <span className="chip">{stats.deliveries.toLocaleString()} since launch</span>
        <span className="chip">{stats.delivered.toLocaleString()} delivered · {stats.lost} lost</span>
        <span className="chip">{stats.fiberCalls.total.toLocaleString()} Fiber calls</span>
        {recorded && <span className="text-[13px] text-ink-2">{statsLive ? "Nothing is waiting right now, so these are the latest finished deliveries." : "Latest finished deliveries, recorded from the testnet post office."}</span>}
      </div>
      <ul className={`grid gap-2 ${compact ? "grid-cols-3 sm:grid-cols-4 md:grid-cols-6" : "grid-cols-2 sm:grid-cols-4 lg:grid-cols-6"}`}>
        {slots.map((d, i) => {
          if (!d) return <li key={i} className="h-[92px] rounded-[10px] border border-dashed rule" aria-hidden />;
          const ps = plainState(d);
          const waiting = d.state === "Deferred";
          const tone = ps.tone === "fiber" ? "var(--fiber)" : ps.tone === "brass" ? "var(--brass)" : ps.tone === "postmark" ? "var(--postmark)" : "var(--ink-2)";
          return (
            <li key={d.id}>
              <Link href={`/track/${d.id}`} className="group block h-[92px] rounded-[10px] border p-2.5 transition-shadow"
                style={{ borderColor: `color-mix(in oklab, ${tone} 45%, transparent)`, background: waiting ? "color-mix(in oklab, var(--brass-glow) 12%, var(--paper-2))" : "var(--paper-2)",
                  boxShadow: d.state === "Succeeded" ? "var(--glow)" : undefined }}>
                <span className="mono block text-[10px] uppercase tracking-[.12em]" style={{ color: tone }}>{ps.word}</span>
                <span className="display block text-[24px] leading-tight">{fmtCkb(d.amountCkb)} <span className="text-[14px]">CKB</span></span>
                <span suppressHydrationWarning className="mono block truncate text-[10.5px] text-ink-2">{d.phone} · {waiting ? `till ${fmtWhen(d.returnAt, { hour: "2-digit", minute: "2-digit" })}` : fmtWhen(d.createdAt, { hour: "2-digit", minute: "2-digit" })}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** The clock: a brass dial with return time, last dispatch and fnn's own fail-back point. */
export function ClockDial({ d }: { d?: Pick<DeliveryView, "createdAt" | "returnAt" | "lastDispatchAt" | "failBackAt" | "leg1TlcExpiry"> | null }) {
  const created = d?.createdAt ?? FACTS.clockExample.createdAt;
  const expiry = d?.leg1TlcExpiry ?? FACTS.clockExample.leg1TlcExpiry;
  const ret = d?.returnAt ?? FACTS.clockExample.returnAt;
  const last = d?.lastDispatchAt ?? FACTS.clockExample.lastDispatchAt;
  const fb = d?.failBackAt ?? FACTS.clockExample.failBackAt;
  const span = expiry - created;
  const ang = (t: number) => -90 + ((t - created) / span) * 300;
  const arc = (a0: number, a1: number, r: number) => {
    const p = (a: number) => [150 + r * Math.cos((a * Math.PI) / 180), 150 + r * Math.sin((a * Math.PI) / 180)];
    const [x0, y0] = p(a0), [x1, y1] = p(a1);
    return `M${x0} ${y0} A${r} ${r} 0 ${a1 - a0 > 180 ? 1 : 0} 1 ${x1} ${y1}`;
  };
  const hand = (a: number, r: number) => [150 + r * Math.cos((a * Math.PI) / 180), 150 + r * Math.sin((a * Math.PI) / 180)];
  const [hx, hy] = hand(ang(ret), 104);
  return (
    <svg suppressHydrationWarning viewBox="0 0 300 300" className="h-auto w-full max-w-[360px]" role="img" aria-label={`Return clock: waits until ${fmtWhen(ret)}; the channel's TLC expires ${fmtWhen(expiry)}`}>
      <circle cx="150" cy="150" r="138" fill="var(--paper-2)" stroke="var(--brass)" strokeWidth="3" />
      <circle cx="150" cy="150" r="126" fill="none" stroke="var(--brass)" strokeWidth="1" opacity=".5" />
      {Array.from({ length: 31 }, (_, i) => { const a = -90 + i * 10; const [x0, y0] = hand(a, 118); const [x1, y1] = hand(a, i % 5 === 0 ? 106 : 112); return <line key={i} x1={x0} y1={y0} x2={x1} y2={y1} stroke="var(--brass)" strokeWidth={i % 5 === 0 ? 2 : 1} />; })}
      <path d={arc(-90, ang(ret), 92)} stroke="var(--brass-glow)" strokeWidth="10" fill="none" strokeLinecap="round" opacity=".85" />
      <path d={arc(ang(last), ang(fb), 92)} stroke="var(--fiber-glow)" strokeWidth="10" fill="none" opacity=".75" />
      <path d={arc(ang(fb), 210, 92)} stroke="var(--postmark)" strokeWidth="10" fill="none" opacity=".75" />
      <line x1="150" y1="150" x2={hx} y2={hy} stroke="var(--ink)" strokeWidth="3" strokeLinecap="round" />
      <circle cx="150" cy="150" r="7" fill="var(--ink)" />
      <text x="150" y="196" textAnchor="middle" className="mono" fontSize="10" letterSpacing=".14em" fill="var(--ink-2)">RETURNS</text>
      <text suppressHydrationWarning x="150" y="220" textAnchor="middle" className="display" fontSize="22" fill="var(--ink)">{fmtWhen(ret)}</text>
    </svg>
  );
}
