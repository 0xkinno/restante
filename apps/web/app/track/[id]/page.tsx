"use client";
import { use, useEffect, useState } from "react";
import Link from "next/link";
import { api, fmtWhen, fmtCkb, fmtDur, plainState, type DeliveryView } from "@/lib/api";
import { ClockDial } from "@/components/Live";
import { Stamp } from "@/components/Motion";

const ORDER = ["Addressed", "Deferred", "Dispatching", "InFlight", "SettlingUpstream", "Succeeded"];
const WORDS: Record<string, string> = { Addressed: "Addressed", Deferred: "Waiting at the post office", Dispatching: "Phone back", InFlight: "On its way to the phone", SettlingUpstream: "Opened", Succeeded: "Delivered", Failed: "Returned" };

export default function Track({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [d, setD] = useState<DeliveryView | null>(null);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    const load = () => api<DeliveryView>(`/deliveries/${id}`).then((x) => alive && setD(x)).catch((e) => alive && setErr((e as Error).message));
    load(); const t = setInterval(load, 2000); return () => { alive = false; clearInterval(t); };
  }, [id]);
  if (err && !d) return <p className="mx-auto max-w-[800px] px-5 pt-20" role="alert">{err}</p>;
  if (!d) return <p className="mx-auto max-w-[800px] px-5 pt-20 text-ink-2">Reading the delivery record...</p>;
  const ps = plainState(d);
  const failed = d.state === "Failed";
  const reached = new Set(d.timeline.map((t) => t.state));
  const steps = failed ? [...ORDER.filter((s) => reached.has(s)), "Failed"] : ORDER;
  return (
    <div className="mx-auto max-w-[1100px] px-5 pt-10 md:px-8">
      <p className="label">Delivery {d.id}</p>
      <div className="mt-2 flex flex-wrap items-center gap-5">
        <h1 className="display text-[44px] md:text-[56px]">{fmtCkb(d.amountCkb)} CKB for {d.phone}</h1>
        {d.state === "Succeeded" && <Stamp kind="delivered" at={d.wakeToLandedMs ? `${fmtDur(d.wakeToLandedMs)} after wake` : undefined} />}
        {failed && ps.tone === "postmark" && <Stamp kind="returned" at={d.reason ?? undefined} />}
      </div>
      <div className="mt-10 grid gap-10 lg:grid-cols-[1fr_360px]">
        <ol className="relative space-y-0 border-l-2 pl-6" style={{ borderColor: "var(--rule-strong)" }}>
          {steps.map((s) => {
            const e = [...d.timeline].reverse().find((t) => t.state === s);
            const done = !!e; const color = s === "Failed" ? "var(--postmark)" : done ? "var(--fiber)" : "var(--rule-strong)";
            return (
              <li key={s} className="relative pb-7">
                <span className="absolute -left-[33px] top-1 grid h-4 w-4 place-items-center rounded-full" style={{ background: done ? color : "var(--paper)", border: `2px solid ${color}` }} aria-hidden />
                <p className="mono text-[11px] uppercase tracking-[.12em]" style={{ color: done ? color : "var(--ink-2)" }}>{s}</p>
                <p className="display text-[24px] leading-tight">{WORDS[s]}</p>
                {e && <p className="text-[14px] text-ink-2">{fmtWhen(e.at, { weekday: "short", hour: "2-digit", minute: "2-digit", second: "2-digit" })}{e.note ? ` · ${e.note}` : ""}</p>}
              </li>
            );
          })}
        </ol>
        <aside className="space-y-5">
          <div className="card p-5"><ClockDial d={d.leg1TlcExpiry ? d : null} />
            <dl className="mono mt-3 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-[12px]">
              <dt className="text-ink-2">wait until</dt><dd>{fmtWhen(d.waitUntil)}</dd>
              <dt className="text-ink-2">tlc expiry</dt><dd>{fmtWhen(d.leg1TlcExpiry)}</dd>
              <dt className="text-ink-2">last dispatch</dt><dd>{fmtWhen(d.lastDispatchAt)}</dd>
              <dt className="text-ink-2">returns at</dt><dd>{fmtWhen(d.returnAt)} ({d.boundBy ?? "..."})</dd>
              <dt className="text-ink-2">fee</dt><dd>{d.feeCkb} CKB {d.feeCharged ? "charged" : "not charged"}</dd>
            </dl>
          </div>
          <div className="card p-5">
            <p className="label">Lock</p><p className="mono mt-1 break-all text-[12px]">{d.hash}</p>
            {d.preimage && <><p className="label mt-3">Secret (the receipt)</p><p className="mono mt-1 break-all text-[12px]" style={{ color: "var(--fiber)" }}>{d.preimage}</p></>}
            <Link href={`/verify?id=${d.id}`} className="btn btn-ghost mt-4 w-full">Verify in your browser</Link>
          </div>
        </aside>
      </div>
    </div>
  );
}
