"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { api, fmtWhen, fmtCkb, plainState, type DeliveryView } from "@/lib/api";

const WAITS = [
  { v: "3m", label: "3 min", note: "to watch a return" },
  { v: "1h", label: "1 hour" },
  { v: "1d", label: "1 day" },
  { v: "3d", label: "3 days" },
  { v: "7d", label: "7 days" },
];

export function SenderPanel({ phoneId, recipient, onSent, compact = false }: { phoneId: string | null; recipient: string; onSent?: (d: DeliveryView) => void; compact?: boolean }) {
  const recallKeys = useRef(new Map<string, string>());
  const [amount, setAmount] = useState("1");
  const [wait, setWait] = useState("1d");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [d, setD] = useState<DeliveryView | null>(null);
  const [progress, setProgress] = useState<string[]>([]);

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
        <div className="perforated mt-5 rounded-[8px] p-4" style={{ background: "var(--paper)" }}>
          <p className="label !text-[10.5px]">Receipt · {d.id}</p>
          <p className="display mt-1 text-[26px] leading-tight" style={{ color: ps.tone === "fiber" ? "var(--fiber)" : ps.tone === "brass" ? "var(--brass)" : ps.tone === "postmark" ? "var(--postmark)" : undefined }}>{ps.word}</p>
          {d.state === "Deferred" && <p className="mt-1 text-[15px]">Waiting for {recipient} · returns {fmtWhen(d.returnAt)} if her phone stays off.</p>}
          {d.state === "Succeeded" && <p className="mt-1 text-[15px]">{fmtCkb(d.amountCkb)} CKB reached {recipient}&apos;s phone. Fee {d.feeCkb} CKB.</p>}
          {d.state === "Failed" && <p className="mt-1 text-[15px]">{fmtCkb(d.amountCkb)} CKB back with Ifeoma. No fee.</p>}
          <div className="mt-3 flex flex-wrap gap-2">
            <Link href={`/track/${d.id}`} className="btn btn-ghost">Track</Link>
            {d.state === "Deferred" && <button onClick={recall} disabled={busy} className="btn btn-danger">Recall</button>}
          </div>
        </div>
      )}
    </div>
  );
}
