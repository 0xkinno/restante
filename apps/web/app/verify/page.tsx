"use client";
import { useEffect, useState } from "react";
import { verifyRecord, type Check, type PublicRecord } from "@restante/relay/verify";
import { api, fmtCkb, type DeliveryView } from "@/lib/api";

export default function VerifyPage() {
  const [list, setList] = useState<DeliveryView[]>([]);
  const [id, setId] = useState("");
  const [rec, setRec] = useState<PublicRecord | null>(null);
  const [checks, setChecks] = useState<Check[] | null>(null);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => {
    api<DeliveryView[]>("/deliveries?limit=40").then((l) => setList(l.filter((d) => d.state === "Succeeded" || d.state === "Failed"))).catch(() => undefined);
    const q = new URLSearchParams(location.search).get("id"); if (q) { setId(q); void run(q); }
  }, []);
  async function run(x: string) {
    setErr(null); setChecks(null);
    try {
      const r = await api<PublicRecord>(`/verify/${x}`);
      setRec(r);
      setChecks(verifyRecord(r)); // computed here, in this browser, with the same code the post office runs
    } catch (e) { setErr((e as Error).message); }
  }
  return (
    <div className="mx-auto max-w-[1000px] px-5 pt-10 md:px-8">
      <p className="label">Verify it yourself</p>
      <h1 className="display mt-2 text-[44px] md:text-[56px]">Don&apos;t trust the post office. Check it.</h1>
      <p className="mt-3 max-w-[60ch] text-ink-2">Pick a delivery. Your browser computes ckb_hash of the revealed secret and checks it equals the payment hash, then recomputes the return time from the TLC expiry the post office recorded off its channel.</p>
      <form className="mt-6 flex flex-wrap gap-2" onSubmit={(e) => { e.preventDefault(); if (id) void run(id); }}>
        <label htmlFor="vid" className="sr-only">Delivery id</label>
        <input id="vid" className="field mono max-w-[340px]" placeholder="d_..." value={id} onChange={(e) => setId(e.target.value)} />
        <button className="btn btn-primary" type="submit">Verify</button>
      </form>
      <div className="mt-4 flex flex-wrap gap-2">
        {list.slice(0, 12).map((d) => <button key={d.id} className="chip min-h-11 !normal-case hover:!text-ink" onClick={() => { setId(d.id); void run(d.id); }}>{d.id} · {fmtCkb(d.amountCkb)} · {d.state === "Succeeded" ? "delivered" : "returned"}</button>)}
      </div>
      {err && <p role="alert" className="mt-4" style={{ color: "var(--postmark)" }}>{err}</p>}
      {checks && rec && (
        <ul className="mt-8 grid gap-3">
          {checks.map((c) => (
            <li key={c.name} className="card flex items-start gap-4 p-5">
              <span className="mono mt-0.5 text-[13px] font-semibold" style={{ color: c.ok === true ? "var(--fiber)" : c.ok === false ? "var(--postmark)" : "var(--ink-2)" }}>{c.ok === true ? "PASS" : c.ok === false ? "FAIL" : "N/A"}</span>
              <div className="min-w-0"><p className="font-medium">{c.name}</p><p className="mono mt-1 break-all text-[12px] text-ink-2">{c.detail}</p></div>
            </li>
          ))}
          <li className="card p-5"><p className="label">Raw record</p><pre tabIndex={0} role="region" aria-label="Raw delivery record" className="mono mt-2 overflow-x-auto text-[12px]">{JSON.stringify(rec, null, 2)}</pre></li>
        </ul>
      )}
    </div>
  );
}
