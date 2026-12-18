import Link from "next/link";
import FACTS from "@/lib/facts.json";
import { REAL_TABLE } from "@/lib/honesty";

type Any = Record<string, any>;
const F = FACTS as Any;
const ms = (x: number | null | undefined) => (x == null ? "..." : x < 2000 ? `${x} ms` : `${(x / 1000).toFixed(1)} s`);

export default function Proof() {
  const p = F.probes ?? {};
  const cf = F.counterfactual ?? null;
  const rp = F.replay ?? null;
  const fb = F.failBack ?? null;
  const breaks = (F.breaks ?? {}) as Record<string, Any | null>;
  return (
    <div className="mx-auto max-w-[1100px] px-5 pt-10 md:px-8">
      <p className="label">Proof · Fiber testnet · fnn {F.fnn}</p>
      <h1 className="display mt-2 text-[44px] md:text-[60px]">Every number, with the run that made it.</h1>
      <p className="mt-3 max-w-[64ch] text-ink-2">Raw JSON for each run is in the repository under <span className="mono">runs/</span>. Facts regenerate with <span className="mono">pnpm facts</span>. Generated {new Date(F.generatedAt).toUTCString()}.</p>

      <h2 className="display mt-12 text-[36px]">Counterfactual</h2>
      <p className="mt-2 max-w-[70ch] text-ink-2">The same phone is switched off and receives {cf?.sends ?? 20} sends of 1 CKB two ways. The zero on the left is the expected result, and the reason Restante exists: on its own, a payment channel network cannot reach a phone that is off.</p>
      <div className="mt-4 grid gap-4 md:grid-cols-2">
        <div className="card p-6"><p className="label">Plain send_payment, phone off</p><p className="display text-[64px]" style={{ color: "var(--postmark)" }}>{cf ? `${cf.plainDelivered} / ${cf.sends}` : "..."}</p><p className="text-[13px] text-ink-2">Expected: no route to a node that is off. The node&apos;s own error:</p><p className="mono mt-1 text-[12px] text-ink-2">{cf?.plainError ?? p.plainSendToOffPhone?.error}</p></div>
        <div className="card p-6"><p className="label">Restante, same phone off</p><p className="display text-[64px]" style={{ color: "var(--fiber)" }}>{cf ? `${cf.restanteDelivered} / ${cf.sends}` : "..."}</p><p className="text-[13px] text-ink-2">held at the post office, then all delivered within {((cf as { wakeToAllSettledMs?: number } | null)?.wakeToAllSettledMs ?? 0) / 1000} s of the phone waking</p></div>
      </div>

      <h2 className="display mt-12 text-[36px]">Supply-band replay</h2>
      <p className="mt-2 text-ink-2">The phone is switched on and off on a NERC Band D style schedule (at least 8 hours of supply a day). Compressed time: one hour is played as one minute.</p>
      {rp ? (
        <dl className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-6">
          {[["sends", rp.sends], ["delivered", rp.delivered], ["returned", rp.returned], ["lost", rp.lost], ["early", rp.early], ["late", rp.late]].map(([k, v]) => <div key={k} className="card p-4"><dt className="label !text-[10.5px]">{k}</dt><dd className="display text-[34px]">{v}</dd></div>)}
        </dl>
      ) : <p className="mt-3 text-ink-2">Running.</p>}

      <h2 className="display mt-12 text-[36px]">Probes</h2>
      <div tabIndex={0} role="region" aria-label="Scrollable content" className="card mt-4 overflow-x-auto !p-0"><table className="w-full min-w-[600px] text-left text-[14px]"><tbody>
        {[
          ["P1", "Plain send to a stopped node", `${p.plainSendToOffPhone?.finalStatus ?? "Failed"} in ${ms(p.plainSendToOffPhone?.ms)}: ${p.plainSendToOffPhone?.error ?? "..."}`],
          ["P2", "Measured TLC expiry minus requested final_expiry_delta", p.measuredExpiryMinusRequestedMs != null ? `+${(p.measuredExpiryMinusRequestedMs / 3.6e6).toFixed(3)} h (the channel's tlc_expiry_delta)` : "..."],
          ["P3", "Post office fails leg 1 back by itself", fb ? `${fb.postInvoice} / payer ${fb.payerStatus}, ${((fb.failBackBeforeExpiryMs ?? 0) / 60000).toFixed(1)} min before expiry` : "running (takes hours)"],
          ["P4", "Same payment hash on two nodes", p.sameHashTwoNodes ? "Allowed: post office and phone both held it" : "..."],
          ["P5", "Phone settles leg 2, post office settles leg 1", `secret learned: ${p.postLearnedPreimage ? "yes" : "..."}; leg 1 settled in ${ms(p.leg1SettleMs)}`],
          ["P6", "Restart the post office while 3 payments are held", p.postRestart ? `back in ${ms(p.postRestart.restartToRpcMs)}; after: ${p.postRestart.statusAfterRestart.join(", ")}; final: ${p.postRestart.finalStates.join(", ")}` : "..."],
          ["P7", "Power button to leg 2 sent / to landed", `${ms(p.wakeToLeg2SentMs)} / ${ms(p.wakeToLandedMs)}`],
        ].map(([k, q, a]) => <tr key={k} className="border-t rule first:border-0 align-top"><td className="mono px-4 py-3">{k}</td><td className="px-4 py-3">{q}</td><td className="mono px-4 py-3 text-[12.5px] text-ink-2">{a}</td></tr>)}
      </tbody></table></div>

      <h2 className="display mt-12 text-[36px]">Break it</h2>
      <ul className="mt-4 grid gap-3 md:grid-cols-2">
        {Object.entries(breaks).map(([k, v]) => <li key={k} className="card p-5"><p className="mono text-[12px] uppercase tracking-[.12em]" style={{ color: v ? "var(--fiber)" : "var(--ink-2)" }}>{v ? "ran" : "pending"} · {k}</p><p className="mt-1 text-[14px] text-ink-2">{v ? v.result : "Not yet run."}</p></li>)}
      </ul>

      <h2 className="display mt-12 text-[36px]">Channels on chain</h2>
      <ul className="mt-4 grid gap-2">{(F.channels as Any[]).map((c) => <li key={c.link} className="card flex flex-wrap items-center justify-between gap-2 p-4"><span className="mono text-[13px]">{c.from} → {c.to} · {c.ckb.toLocaleString()} CKB</span><a className="text-[13px] underline" href={c.link}>funding tx on the explorer</a></li>)}</ul>

      <h2 className="display mt-12 text-[36px]">What is real</h2>
      <ul className="mt-4 grid gap-2">{REAL_TABLE.map((r) => <li key={r.part} className="card p-4"><span className="font-medium">{r.part}</span> <span className="chip ml-2">{r.status}</span><p className="mt-1 text-[14px] text-ink-2">{r.detail}</p></li>)}</ul>
      <p className="mt-10"><Link className="btn btn-ghost" href="/verify">Verify a delivery in your browser</Link></p>
    </div>
  );
}
