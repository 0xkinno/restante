"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { api, fmtWhen, fmtCkb, plainState, type DeliveryView } from "@/lib/api";

const WAITS = [
  { v: "3m", label: "3 min", note: "to watch a return", ms: 3 * 60_000 },
  { v: "1h", label: "1 hour", ms: 3_600_000 },
  { v: "1d", label: "1 day", ms: 86_400_000 },
  { v: "3d", label: "3 days", ms: 3 * 86_400_000 },
  { v: "7d", label: "7 days", ms: 7 * 86_400_000 },
];

export function SenderPanel({ phoneId, recipient, onSent, compact = false }: { phoneId: string | null; recipient: string; onSent?: (d: DeliveryView) => void; compact?: boolean }) {
  const recallKeys = useRef(new Map<string, string>());
  const [amount, setAmount] = useState("1");
  const [wait, setWait] = useState("1d");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [d, setD] = useState<DeliveryView | null>(null);
  const [progress, setProgress] = useState<string[]>([]);
  // the deadline shown before sending; computed after mount so server and browser render the same first frame
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => { setNow(Date.now()); const t = setInterval(() => setNow(Date.now()), 30_000); return () => clearInterval(t); }, []);
  const waitMs = WAITS.find((w) => w.v === wait)?.ms ?? 86_400_000;

  useEffect(() => {
    if (!d || d.state === "Succeeded" || d.state === "Failed") return;
    const t = setInterval(async () => { try { setD(await api<DeliveryView>(`/deliveries/${d.id}`)); } catch { /* keep */ } }, 1500);
    return () => clearInterval(t);
  }, [d]);

  const send = async () => {
    if (!phoneId) return;
    setBusy(true); setErr(null); setD(null);
    setProgress(["Making the hold invoice on her phone's lock"]);
    const t1 = setTimeout(() => setProgress((p) => [...p, "Ifeoma's node paying the post office"]), 600);
    try {
      const r = await api<DeliveryView>("/deliveries", { phoneId, amountCkb: amount, wait, from: "ifeoma" });
      clearTimeout(t1);
      setProgress((p) => [...p, r.state === "Deferred" ? "Held at the post office. Clock read off the channel." : "Sent"]);
      if (r.recallKey) recallKeys.current.set(r.id, r.recallKey);
      setD(r); onSent?.(r);
    } catch (e) { clearTimeout(t1); setErr((e as Error).message); setProgress([]); }
    finally { setBusy(false); }
  };
  const recall = async () => {
    if (!d) return;
    setBusy(true);
    try { setD(await api<DeliveryView>(`/deliveries/${d.id}/recall`, { recallKey: recallKeys.current.get(d.id) })); } catch (e) { setErr((e as Error).message); }
    finally { setBusy(false); }
  };

  const ps = d ? plainState(d) : null;
  return (
    <div className={`card ${compact ? "p-5" : "p-6 md:p-8"}`}>
      <p className="label">Ifeoma · Lagos · demo wallet</p>
      <h2 className="display mt-2 text-[34px] leading-tight">Send to {recipient}</h2>
      <div className="mt-5 grid gap-4">
        <label className="grid gap-1.5">
          <span className="text-[14px] text-ink-2">Amount (CKB, testnet)</span>
          <div className="flex flex-wrap gap-2">
            {["1", "2", "5", "10"].map((a) => (
              <button key={a} onClick={() => setAmount(a)} className={`btn !min-w-[56px] ${amount === a ? "btn-primary" : "btn-ghost"}`} aria-pressed={amount === a}>{a}</button>
            ))}
          </div>
        </label>
        <fieldset className="grid gap-1.5">
          <legend className="mb-1.5 text-[14px] text-ink-2">How long should it wait for her?</legend>
          <div className="flex flex-wrap gap-2">
            {WAITS.map((w) => (
              <button key={w.v} onClick={() => setWait(w.v)} className={`btn ${wait === w.v ? "btn-primary" : "btn-ghost"}`} aria-pressed={wait === w.v} aria-label={w.note ? `${w.label}, ${w.note}` : w.label} title={w.note}>{w.label}</button>
            ))}
          </div>
        </fieldset>
        <div className="flex items-center gap-3 rounded-[12px] border px-4 py-3" style={{ borderColor: "color-mix(in oklab, var(--brass) 45%, transparent)", background: "color-mix(in oklab, var(--brass) 8%, transparent)" }} aria-live="polite">
          <span className="dot shrink-0" style={{ color: "var(--brass)" }} aria-hidden="true" />
          <p className="text-[14.5px] leading-snug">If her phone stays off, it comes back to you by <strong className="font-semibold">{now ? fmtWhen(now + waitMs) : "..."}</strong>. You can also recall it any time before it lands.</p>
        </div>
        <button className="btn btn-primary !min-h-[52px] text-[16px]" onClick={send} disabled={!phoneId || busy} data-primary>
          {busy && !d ? "Sending..." : `Send ${amount} CKB`}
        </button>
        <p className="text-[13px] text-ink-2">Fee 0.5%, charged only if it lands. If her phone stays off, the money comes back to you and costs nothing.</p>
      </div>

      {progress.length > 0 && (
        <ol className="mono mt-5 space-y-1 text-[12px] text-ink-2" aria-live="polite">{progress.map((p, i) => <li key={i}>&gt; {p}</li>)}</ol>
      )}
      {err && <p role="alert" className="mt-4 text-[14px]" style={{ color: "var(--postmark)" }}>{err}</p>}

      {d && ps && (
        <div className="perforated mt-5 rounded-[6px] border px-5 pb-5 pt-6" style={{ background: "var(--paper)", borderColor: "var(--rule-strong)" }}>
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="mono text-[11px] uppercase tracking-[.14em] text-ink-2">Receipt</p>
              <p className="display mt-1 text-[30px] leading-none" style={{ color: ps.tone === "fiber" ? "var(--fiber)" : ps.tone === "brass" ? "var(--brass)" : ps.tone === "postmark" ? "var(--postmark)" : undefined }}>{ps.word}</p>
            </div>
            <p className="mono rounded-full border px-2.5 py-1 text-[11px] text-ink-2" style={{ borderColor: "var(--rule-strong)" }}>{d.id}</p>
          </div>
          <dl className="mt-4 grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 border-t pt-4 text-[14.5px]" style={{ borderColor: "var(--rule)" }}>
            <dt className="text-ink-2">Amount</dt><dd className="font-medium">{fmtCkb(d.amountCkb)} CKB</dd>
            <dt className="text-ink-2">To</dt><dd className="font-medium">{recipient}&apos;s phone</dd>
            {d.state === "Deferred" && <><dt className="text-ink-2">Comes back</dt><dd className="font-medium">{fmtWhen(d.returnAt)}, if her phone stays off</dd></>}
            {d.state === "Succeeded" && <><dt className="text-ink-2">Fee</dt><dd className="font-medium">{d.feeCkb} CKB</dd></>}
            {d.state === "Failed" && <><dt className="text-ink-2">Result</dt><dd className="font-medium">Back with Ifeoma. No fee.</dd></>}
          </dl>
          <div className="mt-4 flex flex-wrap gap-2">
            <Link href={`/track/${d.id}`} className="btn btn-ghost">Track</Link>
            {d.state === "Deferred" && <button onClick={recall} disabled={busy} className="btn btn-danger">Recall</button>}
          </div>
        </div>
      )}
    </div>
  );
}
