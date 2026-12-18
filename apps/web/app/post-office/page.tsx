"use client";
import { useEffect, useState } from "react";
import { Pigeonholes, useStats } from "@/components/Live";
import { api, fmtDur } from "@/lib/api";

interface Health { ok: boolean; at: number; nodes: { name: string; role: string; up: boolean; version?: string; channels?: number; peers?: number }[] }
interface Chs { channels: { peer: string; state: string; localCkb: string; remoteCkb: string; pendingTlcs: { hash: string; amountCkb: string; expiry: number }[] }[] }

export default function PostOfficePage() {
  const { stats } = useStats();
  const [h, setH] = useState<Health | null>(null);
  const [c, setC] = useState<Chs | null>(null);
  useEffect(() => {
    const load = () => { api<Health>("/health").then(setH).catch(() => undefined); api<Chs>("/channels").then(setC).catch(() => undefined); };
    load(); const t = setInterval(load, 5000); return () => clearInterval(t);
  }, []);
  return (
    <div className="mx-auto max-w-[1200px] px-5 pt-10 md:px-8">
      <p className="label">The post office · live</p>
      <h1 className="display mt-2 text-[44px] md:text-[60px]">Pigeonholes</h1>
      <p className="mt-3 max-w-[60ch] text-ink-2">Every payment that is waiting for a phone sits here, locked. Since launch: {stats?.delivered ?? "..."} delivered, {stats?.returned ?? "..."} returned, {stats?.lost ?? "..."} lost. Median from wake to landed: {fmtDur(stats?.wakeToLandedMs.p50)}.</p>
      <div className="mt-8"><Pigeonholes /></div>
      <h2 className="display mt-16 text-[36px]">Nodes</h2>
      <ul className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
        {h?.nodes.map((n) => (
          <li key={n.name} className="card p-4">
            <p className="mono flex items-center gap-2 text-[12px] uppercase tracking-[.12em]"><span className="dot" style={{ color: n.up ? "var(--fiber)" : "var(--postmark)" }} aria-hidden />{n.name}</p>
            <p className="mt-1 text-[14px] text-ink-2">{n.role} · {n.up ? `fnn ${n.version} · ${n.channels} ch` : "switched off"}</p>
          </li>
        ))}
      </ul>
      <h2 className="display mt-16 text-[36px]">The post office&apos;s channels</h2>
      <p className="mt-2 text-[14px] text-ink-2">Read from <span className="mono">list_channels</span> on the post office node. Held payments show as pending TLCs with their expiry.</p>
      <div tabIndex={0} role="region" aria-label="Scrollable content" className="card mt-4 overflow-x-auto !p-0">
        <table className="w-full min-w-[640px] text-left text-[14px]">
          <thead><tr className="label"><th className="px-4 py-3 font-normal">Peer</th><th className="px-4 py-3 font-normal">State</th><th className="px-4 py-3 font-normal">Post side</th><th className="px-4 py-3 font-normal">Peer side</th><th className="px-4 py-3 font-normal">Held TLCs</th></tr></thead>
          <tbody>{c?.channels.map((x, i) => (
            <tr key={i} className="border-t rule"><td className="mono px-4 py-2">{x.peer}</td><td className="px-4 py-2">{x.state}</td><td className="px-4 py-2">{Number(x.localCkb).toFixed(2)} CKB</td><td className="px-4 py-2">{Number(x.remoteCkb).toFixed(2)} CKB</td>
              <td className="mono px-4 py-2 text-[12px]">{x.pendingTlcs.length ? x.pendingTlcs.map((t) => `${t.amountCkb} exp ${new Date(t.expiry).toISOString().slice(5, 16)}`).join(", ") : "none"}</td></tr>
          ))}</tbody>
        </table>
      </div>
    </div>
  );
}
