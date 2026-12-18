"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { api, subscribe, fmtCkb, fmtWhen, fmtDur, plainState, type DeliveryView, type PhoneView } from "@/lib/api";
import { getSecret } from "@/lib/phoneKeys";
import { Stamp } from "./Motion";
import { PowerIcon } from "./Nav";

function Envelope({ d, fresh }: { d: DeliveryView; fresh: boolean }) {
  const ps = plainState(d);
  const delivered = d.state === "Succeeded";
  const returned = d.state === "Failed" && ps.tone === "postmark";
  return (
    <motion.li layout initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}
      className="perforated relative rounded-[6px] p-3 pr-2" style={{ background: "var(--paper)", color: "var(--ink)" }}>
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="mono text-[9.5px] uppercase tracking-[.14em] text-ink-2">From {d.sender === "external" ? "a Fiber wallet" : d.sender === "ifeoma" ? "Ifeoma" : "a sender"}</p>
          <p className="display text-[30px] leading-none">{fmtCkb(d.amountCkb)} <span className="text-[15px]">CKB</span></p>
        </div>
        <Link href={`/track/${d.id}`} className="mono shrink-0 text-[10px] underline text-ink-2">track</Link>
      </div>
      {d.state === "Deferred" && <p className="mono mt-2 text-[10.5px]" style={{ color: "var(--brass)" }}>waiting · returns {fmtWhen(d.returnAt)}</p>}
      {(d.state === "InFlight" || d.state === "Dispatching" || d.state === "SettlingUpstream") && <p className="mono mt-2 text-[10.5px]" style={{ color: "var(--fiber)" }}>opening the envelope...</p>}
      {(delivered || returned) && (
        <div className="mt-2">{fresh ? <Stamp kind={delivered ? "delivered" : "returned"} at={delivered && d.wakeToLandedMs ? `${fmtDur(d.wakeToLandedMs)} after wake` : fmtWhen(d.timeline.at(-1)?.at)} />
          : <span className="mono text-[10.5px] font-semibold tracking-[.14em]" style={{ color: delivered ? "var(--fiber)" : "var(--postmark)" }}>{delivered ? "DELIVERED" : "RETURNED TO SENDER"}</span>}</div>
      )}
      {d.state === "Failed" && !returned && <p className="mono mt-2 text-[10.5px] text-ink-2">{ps.word.toLowerCase()}</p>}
    </motion.li>
  );
}

export function PhoneScreen({ phoneId, label, onState }: { phoneId: string; label: string; onState?: (p: PhoneView | null, list: DeliveryView[]) => void }) {
  const [phone, setPhone] = useState<PhoneView | null>(null);
  const [list, setList] = useState<DeliveryView[]>([]);
  const [boot, setBoot] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const seenFinal = useRef<Set<string>>(new Set());
  const [fresh, setFresh] = useState<Set<string>>(new Set());
  const opening = useRef<Set<string>>(new Set());
  const first = useRef(true);
  const target = useRef<boolean | null>(null); // the power state the user last asked for

  const load = useCallback(async () => {
    try {
      const [p, l] = await Promise.all([api<PhoneView>(`/phones/${phoneId}`), api<DeliveryView[]>(`/deliveries?phone=${phoneId}`)]);
      setPhone(p); setList(l);
      // unlock the side button as soon as the phone has reached the state that was asked for,
      // without depending on the power event arriving over the stream
      if (target.current !== null && p.on === target.current && !p.powering) { target.current = null; setBusy(false); }
      const nf = new Set(fresh);
      for (const d of l) {
        const fin = d.state === "Succeeded" || d.state === "Failed";
        if (fin && !seenFinal.current.has(d.id)) { seenFinal.current.add(d.id); if (!first.current) nf.add(d.id); }
      }
      first.current = false;
      if (nf.size !== fresh.size) setFresh(nf);
      // The phone opens envelopes that have reached its node, with the secret only it holds.
      if (p.online) for (const d of l) if (d.state === "InFlight" && !opening.current.has(d.id)) void open(d);
    } catch (e) { setErr((e as Error).message); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phoneId, fresh]);

  async function open(d: DeliveryView) {
    opening.current.add(d.id);
    try {
      const secret = await getSecret(d.hash);
      if (!secret) { setErr("This envelope was addressed to a key this browser does not hold."); return; }
      for (let i = 0; i < 40; i++) {
        try { await api(`/deliveries/${d.id}/release`, { preimage: secret }); setBoot((b) => [...b, "Phone opened the envelope"]); break; }
        catch (e) { if (!/not reached|nothing to open/.test((e as Error).message)) throw e; await new Promise((r) => setTimeout(r, 1000)); }
      }
      await load();
    } catch (e) { setErr((e as Error).message); }
    finally { opening.current.delete(d.id); }
  }

  useEffect(() => { onState?.(phone, list); }, [phone, list, onState]);
  useEffect(() => {
    load();
    const t = setInterval(load, 2500);
    const off = subscribe({ phone: phoneId }, (e) => {
      if (e.type === "power" && e.step) setBoot((b) => (e.on === false ? [e.step!] : [...b.slice(-6), e.step! + (e.ms ? ` · ${(e.ms / 1000).toFixed(1)} s` : "")]));
      if (e.type === "power" && e.done) { target.current = null; setBusy(false); }
      load();
    });
    return () => { clearInterval(t); off(); };
  }, [load, phoneId]);

  const press = async () => {
    if (!phone || busy) return;
    setBusy(true); setErr(null); target.current = !phone.on;
    setBoot(phone.on ? [] : ["Pressing power"]);
    setPhone({ ...phone, on: !phone.on });
    try { await api(`/phones/${phoneId}/power`, { on: !phone.on }); } catch (e) { setErr((e as Error).message); setBusy(false); }
    setTimeout(() => setBusy(false), 45_000);
  };

  const on = !!phone?.on;
  const whose = label === "My" ? "your" : `${label}'s`;
  const visible = list.slice(0, 6);
  return (
    <div className="relative mx-auto w-[300px] max-w-full select-none">
      {/* side power button */}
      <button onClick={press} disabled={!phone || busy} aria-label={on ? `Switch ${whose} phone off` : `Switch ${whose} phone on`} aria-pressed={on}
        className="group absolute -right-[33px] top-[110px] z-10 h-[84px] w-[44px] disabled:opacity-60" data-primary>
        {/* the visible button is 12 px wide; the tap area is 44 px */}
        <span aria-hidden className="absolute left-[22px] top-[10px] block h-[64px] w-[12px] rounded-r-[5px] transition-transform group-active:translate-x-[-2px]"
          style={{ background: "var(--ink)", boxShadow: busy ? "var(--glow)" : undefined }} />
      </button>
      <div className="rounded-[44px] p-[11px]" style={{ background: "var(--ink)", boxShadow: "0 30px 80px -30px color-mix(in oklab, var(--ink) 70%, transparent)" }}>
        <div className="relative h-[560px] overflow-hidden rounded-[34px]" style={{ background: on ? "linear-gradient(180deg, color-mix(in oklab, var(--fiber-glow) 14%, #0F1C33), #0A1426)" : "#03060c" }}>
          <div className="absolute left-1/2 top-2 h-[22px] w-[92px] -translate-x-1/2 rounded-full bg-black" aria-hidden />
          <AnimatePresence mode="wait">
            {!on ? (
              <motion.div key="off" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="flex h-full flex-col items-center justify-center gap-4 px-8 text-center">
                <span style={{ color: "var(--postmark)", opacity: 0.75 }}><PowerIcon size={34} /></span>
                <p className="text-[15px] text-[#c9cfdb]">Phone off. Payments will wait.</p>
                {busy && <p className="mono text-[11px] text-[#8b95a8]">{boot.at(-1) ?? "..."}</p>}
                <p className="mono text-[10.5px] uppercase tracking-[.14em] text-[#8a93a6]">press the side button</p>
              </motion.div>
            ) : (
              <motion.div key="on" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="flex h-full flex-col px-4 pb-4 pt-10 text-[#E9E4D8]">
                <div className="mb-3 flex items-center justify-between">
                  <span className="display text-[22px]">{label === "My" ? "My phone" : `${label}'s phone`}</span>
                  <span className="mono text-[10px] uppercase tracking-[.14em]" style={{ color: phone?.online ? "#2EF2D0" : "#D8B46A" }}>{phone?.online ? "online" : "connecting"}</span>
                </div>
                {boot.length > 0 && (
                  <ol className="mono mb-3 space-y-0.5 text-[10.5px] text-[#97A3BA]" aria-live="polite">
                    {boot.slice(-4).map((b, i) => <li key={i}>&gt; {b}</li>)}
                  </ol>
                )}
                <ul className="flex-1 space-y-2 overflow-y-auto pr-1" aria-label="Envelopes">
                  {visible.length === 0 && <li className="mt-10 text-center text-[14px] text-[#97A3BA]">No envelopes yet.</li>}
                  {visible.map((d) => <Envelope key={d.id} d={d} fresh={fresh.has(d.id)} />)}
                </ul>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
      <p className="mono mt-3 text-center text-[10.5px] text-ink-2">node {phone?.node ?? "..."} · keys in this browser{phone ? ` · ${phone.slotsLeft} receive slots` : ""}</p>
      {err && <p role="alert" className="mt-2 text-center text-[13px]" style={{ color: "var(--postmark)" }}>{err}</p>}
    </div>
  );
}

export { plainState };
