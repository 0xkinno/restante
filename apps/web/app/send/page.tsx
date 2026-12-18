"use client";
import { useEffect, useState } from "react";
import { SenderPanel } from "@/components/Sender";
import { ensurePhone } from "@/lib/phoneKeys";
import { api, type PhoneView } from "@/lib/api";

export default function SendPage() {
  const [phoneId, setPhoneId] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [phone, setPhone] = useState<PhoneView | null>(null);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => {
    const q = new URLSearchParams(location.search).get("phone");
    if (q) { setPhoneId(q); setCode(q); } else ensurePhone("try").then((p) => setPhoneId(p.id)).catch((e) => setErr((e as Error).message));
  }, []);
  useEffect(() => {
    if (!phoneId) return;
    const load = () => api<PhoneView>(`/phones/${phoneId}`).then(setPhone).catch((e) => setErr((e as Error).message));
    load(); const t = setInterval(load, 4000); return () => clearInterval(t);
  }, [phoneId]);
  return (
    <div className="mx-auto grid max-w-[1100px] gap-8 px-5 pt-10 md:px-8 lg:grid-cols-[1fr_360px]">
      <div>
        <p className="label">Send</p>
        <h1 className="display mt-2 mb-6 text-[44px] md:text-[56px]">Pay now. It waits for her.</h1>
        <SenderPanel phoneId={phoneId} recipient={phone?.label === "My phone" ? "this phone" : "Mama"} />
      </div>
      <aside className="card h-fit p-6">
        <p className="label">Recipient phone</p>
        <p className="display mt-2 text-[28px]">{phone ? (phone.on ? "Phone on" : "Phone off") : "..."}</p>
        <p className="mt-1 text-[14px] text-ink-2">{phone?.on ? "It will land in seconds." : "It will wait at the post office until the phone wakes."}</p>
        <p className="mono mt-3 text-[12px] text-ink-2">node {phone?.node ?? "..."} · room for {phone?.link.outboundCkb ?? "..."} CKB</p>
        <form className="mt-5 grid gap-2" onSubmit={(e) => { e.preventDefault(); if (code.trim()) setPhoneId(code.trim()); }}>
          <label htmlFor="code" className="text-[14px] text-ink-2">Or send to another phone code</label>
          <input id="code" className="field mono" placeholder="p_..." value={code} onChange={(e) => setCode(e.target.value)} />
          <button className="btn btn-ghost" type="submit">Use this phone</button>
        </form>
        {err && <p role="alert" className="mt-3 text-[13px]" style={{ color: "var(--postmark)" }}>{err}</p>}
      </aside>
    </div>
  );
}
