"use client";
import { use, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { PhoneScreen } from "@/components/Phone";
import { ensurePhone } from "@/lib/phoneKeys";

export default function PhonePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const [err, setErr] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [making, setMaking] = useState(false);
  const [ready, setReady] = useState(false);
  useEffect(() => { if (id !== "new" && typeof window !== "undefined" && sessionStorage.getItem("restante-fresh") === id) { setReady(true); sessionStorage.removeItem("restante-fresh"); } }, [id]);
  const make = () => {
    setMaking(true); setErr(null);
    ensurePhone("own").then((p) => { sessionStorage.setItem("restante-fresh", p.id); router.replace(`/phone/${p.id}`); }).catch((e) => { setErr((e as Error).message); setMaking(false); });
  };
  if (id === "new") return (
    <div className="mx-auto max-w-[720px] px-5 pt-14 md:px-8">
      <p className="label">Use your own phone</p>
      <h1 className="display mt-2 text-[40px] leading-tight md:text-[52px]">Make this phone the one that holds the key.</h1>
      <p className="mt-4 max-w-[56ch] text-[17px] text-ink-2">Money sent to you is locked with a secret. Whoever holds the secret can open it. So the secret is made here, on your phone, and never leaves it. The post office only ever sees a fingerprint of it, which is enough to hold the money but not to take it.</p>
      <ol className="mt-8 grid gap-3">
        {[
          ["Make the keys", "Your browser makes ten secrets and keeps them in its own storage. Takes a second."],
          ["Share your send link", "Anyone can send to it. The money waits at the post office while your phone is off."],
          ["Switch on and receive", "When your phone is on, it opens the envelope with its secret and the money lands."],
        ].map(([h, t], i) => (
          <li key={h} className="card flex gap-4 p-4">
            <span className="display text-[28px] leading-none" style={{ color: "var(--fiber)" }}>{i + 1}</span>
            <div><p className="font-medium">{h}</p><p className="text-[14.5px] text-ink-2">{t}</p></div>
          </li>
        ))}
      </ol>
      <button className="btn btn-primary mt-8 !min-h-[52px] px-6 text-[16px]" onClick={make} disabled={making}>{making ? "Making the keys on this device..." : "Make this phone's keys"}</button>
      <p className="mt-3 text-[13px] text-ink-2">Use the same browser later to receive. Clearing its storage removes the keys, and anything still waiting for them goes back to the sender.</p>
      {err && <p role="alert" className="mt-4" style={{ color: "var(--postmark)" }}>{err}</p>}
    </div>
  );
  const link = typeof window !== "undefined" ? `${location.origin}/send?phone=${id}` : "";
  return (
    <div className="mx-auto grid max-w-[1000px] items-start gap-10 px-5 pt-10 md:grid-cols-[1fr_auto] md:px-8">
      <div>
        <p className="label">This phone</p>
        <h1 className="display mt-2 text-[44px] md:text-[56px]">Your phone holds the key.</h1>
        {ready && (
          <p role="status" className="mt-4 inline-flex items-center gap-2 rounded-full border px-4 py-2 text-[14.5px]" style={{ borderColor: "color-mix(in oklab, var(--fiber) 50%, transparent)", background: "color-mix(in oklab, var(--fiber) 10%, transparent)" }}>
            <span className="dot" style={{ color: "var(--fiber)" }} aria-hidden="true" />Set up. This phone is ready to receive.
          </p>
        )}
        <p className="mt-4 max-w-[48ch] text-[17px] text-ink-2">The secrets that open money sent to this phone were made in this browser and live in its storage. Switch the phone off, have someone send to it, switch it back on, and watch it land.</p>
        <div className="card mt-6 p-5">
          <p className="label">Phone code</p>
          <p className="mono mt-1 break-all text-[18px]">{id}</p>
          <div className="mt-4 flex flex-wrap gap-2">
            <button className="btn btn-primary" onClick={() => { navigator.clipboard?.writeText(link); setCopied(true); }}>{copied ? "Link copied" : "Copy the send link"}</button>
            <Link className="btn btn-ghost" href={`/send?phone=${id}`}>Send to it from here</Link>
          </div>
        </div>
      </div>
      <PhoneScreen phoneId={id} label="My" />
    </div>
  );
}
