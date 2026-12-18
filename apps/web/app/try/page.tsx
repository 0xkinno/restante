"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { SenderPanel } from "@/components/Sender";
import { PhoneScreen } from "@/components/Phone";
import { ensurePhone } from "@/lib/phoneKeys";
import { api } from "@/lib/api";

const STEPS = [
  "Mama's phone is off. That is a real Fiber node, stopped.",
  "Send 1 CKB. It is held at the post office, with a return time read off the channel.",
  "Press the phone's side button. Her node starts and the post office sees her again.",
  "Leg 2 arrives on the same lock. Her phone opens it with the secret only this browser holds.",
  "Delivered. The sender's receipt is the secret itself.",
  "Try again and press Recall instead: the money comes back in seconds, no fee.",
];

export default function TryPage() {
  const [phone, setPhone] = useState<{ id: string; node: string } | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [tour, setTour] = useState<number | null>(null);
  const prepared = useRef(false);

  useEffect(() => {
    if (prepared.current) return;
    prepared.current = true;
    ensurePhone("try").then(async (p) => {
      setPhone(p);
      // Start every visit with the phone dark, unless envelopes are already on their way to it.
      const s = await api<{ on: boolean }>(`/phones/${p.id}`);
      const waiting = await api<{ state: string }[]>(`/deliveries?phone=${p.id}`);
      if (s.on && !waiting.some((d) => d.state === "InFlight" || d.state === "Dispatching")) await api(`/phones/${p.id}/power`, { on: false });
    }).catch((e) => setErr(`The post office did not answer: ${(e as Error).message}`));
    if (new URLSearchParams(location.search).get("tour") === "1") setTour(0);
  }, []);

  useEffect(() => {
    if (tour === null) return;
    const k = (e: KeyboardEvent) => {
      if (e.key === "Escape") setTour(null);
      if (e.key === "ArrowRight" || e.key === " ") { e.preventDefault(); setTour((t) => (t === null ? t : Math.min(STEPS.length - 1, t + 1))); }
      if (e.key === "ArrowLeft") setTour((t) => (t === null ? t : Math.max(0, t - 1)));
    };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [tour]);

  return (
    <div className="mx-auto max-w-[1200px] px-5 pb-10 pt-10 md:px-8">
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="label">The 60-second judge door · real Fiber testnet</p>
          <h1 className="display mt-2 text-[44px] md:text-[60px]">Send to a phone that&apos;s off.</h1>
        </div>
        <button className="btn btn-ghost" onClick={() => setTour(0)}>Guided tour</button>
      </div>
      <ol className="mb-8 grid gap-2 text-[14.5px] text-ink-2 md:grid-cols-3">
        <li><span className="mono mr-2" style={{ color: "var(--fiber)" }}>1</span>Send 1 CKB while her phone is off.</li>
        <li><span className="mono mr-2" style={{ color: "var(--fiber)" }}>2</span>Press the phone&apos;s side button.</li>
        <li><span className="mono mr-2" style={{ color: "var(--fiber)" }}>3</span>Watch it land, or press Recall to get it back.</li>
      </ol>
      {err && <p role="alert" className="card mb-6 p-4" style={{ color: "var(--postmark)" }}>{err}</p>}
      <div className="grid items-start gap-10 lg:grid-cols-[1fr_auto]">
        <SenderPanel phoneId={phone?.id ?? null} recipient="Mama" />
        <div className="lg:sticky lg:top-24">{phone ? <PhoneScreen phoneId={phone.id} label="Mama" /> : <div className="h-[600px] w-[300px] animate-pulse rounded-[44px]" style={{ background: "var(--paper-2)" }} />}</div>
      </div>
      <p className="mt-10 text-[14px] text-ink-2">Want your own phone as the recipient? <Link className="underline" href="/phone/new">Open the phone page on it</Link>. The secret is made on that device.</p>

      {tour !== null && (
        <div role="dialog" aria-modal="true" aria-label="Guided tour" className="fixed inset-x-3 bottom-4 z-[70] mx-auto max-w-[560px] rounded-[16px] border rule p-5"
          style={{ background: "var(--paper)", boxShadow: "var(--glow)" }}>
          <p className="label">Step {tour + 1} of {STEPS.length}</p>
          <p className="display mt-1 text-[24px] leading-snug">{STEPS[tour]}</p>
          <div className="mt-4 flex justify-between gap-2">
            <button className="btn btn-ghost" onClick={() => setTour(null)}>Close</button>
            <div className="flex gap-2">
              <button className="btn btn-ghost" disabled={tour === 0} onClick={() => setTour(tour - 1)}>Back</button>
              <button className="btn btn-primary" onClick={() => (tour === STEPS.length - 1 ? setTour(null) : setTour(tour + 1))}>{tour === STEPS.length - 1 ? "Done" : "Next"}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
