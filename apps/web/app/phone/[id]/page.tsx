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
  useEffect(() => {
    if (id === "new") ensurePhone("own").then((p) => router.replace(`/phone/${p.id}`)).catch((e) => setErr((e as Error).message));
  }, [id, router]);
  if (id === "new") return <div className="mx-auto max-w-[600px] px-5 pt-20 text-center"><p className="display text-[32px]">Making this phone&apos;s keys...</p><p className="mt-2 text-ink-2">Ten secrets are being made on this device. Only their hashes leave it.</p>{err && <p role="alert" style={{ color: "var(--postmark)" }}>{err}</p>}</div>;
  const link = typeof window !== "undefined" ? `${location.origin}/send?phone=${id}` : "";
  return (
    <div className="mx-auto grid max-w-[1000px] items-start gap-10 px-5 pt-10 md:grid-cols-[1fr_auto] md:px-8">
      <div>
        <p className="label">This phone</p>
        <h1 className="display mt-2 text-[44px] md:text-[56px]">Your phone holds the key.</h1>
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
