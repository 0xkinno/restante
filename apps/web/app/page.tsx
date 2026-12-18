import Link from "next/link";
import { PostOffice } from "@/components/hero/PostOffice";
import { GlowCard, Reveal, SmoothScroll } from "@/components/Motion";
import { LiveRecord, StatRow, Pigeonholes, ClockDial } from "@/components/Live";
import { CountUp, PowerDay, Ticker } from "@/components/Extras";
import { MARKET } from "@/lib/market";
import { REAL_TABLE } from "@/lib/honesty";
import FACTS from "@/lib/facts.json";

const FILM = process.env.NEXT_PUBLIC_FILM_URL ?? "";

function Section({ n, id, title, kicker, children }: { n: string; id: string; title: React.ReactNode; kicker?: string; children: React.ReactNode }) {
  return (
    <section id={id} className="relative mx-auto max-w-[1200px] scroll-mt-24 px-5 pt-20 md:px-8 md:pt-24">
      <Reveal>
        <div className="relative mb-10 grid gap-4 border-t rule pt-6 md:grid-cols-[120px_1fr]">
          <span className="numeral pointer-events-none absolute -top-2 right-0 hidden select-none md:block" aria-hidden>{n}</span>
          <span className="mono flex items-center gap-2 text-[13px] text-ink-2"><span className="inline-block h-px w-6" style={{ background: "var(--fiber)" }} />{n}</span>
          <div className="relative">
            {kicker && <p className="label mb-3">{kicker}</p>}
            <h2 className="display max-w-[22ch] text-[40px] md:text-[56px]">{title}</h2>
          </div>
        </div>
      </Reveal>
      {children}
    </section>
  );
}

function Vignette({ kind }: { kind: "key" | "hold" | "land" }) {
  return (
    <svg viewBox="0 0 240 120" className="mb-5 h-auto w-full" aria-hidden>
      <rect x="1" y="1" width="238" height="118" rx="12" fill="var(--paper)" stroke="var(--rule)" />
      {kind === "key" && (<g>
        <g transform="translate(-44 0)">
        <rect x="88" y="16" width="64" height="92" rx="10" fill="var(--ink)" />
        <rect x="94" y="26" width="52" height="70" rx="4" fill="color-mix(in oklab, var(--fiber-glow) 35%, var(--paper))" />
        <circle cx="114" cy="58" r="9" fill="none" stroke="var(--ink)" strokeWidth="2.5" /><path d="M121 62l14 8M130 67l-3 5M134 70l-3 5" stroke="var(--ink)" strokeWidth="2.5" strokeLinecap="round" />
        </g>
        <text x="124" y="48" className="mono" fontSize="10" fill="var(--ink-2)">secret: stays</text>
        <text x="124" y="80" className="mono" fontSize="10" fill="var(--fiber)">hash: leaves</text>
      </g>)}
      {kind === "hold" && (<g>
        {[0, 1, 2, 3].map((i) => <rect key={i} x={48 + i * 38} y="40" width="30" height="30" rx="4" fill={i === 2 ? "var(--fiber-glow)" : "var(--paper-2)"} stroke="var(--ink)" />)}
        <rect x="48" y="74" width="144" height="8" rx="2" fill="var(--ink)" />
        <circle cx="139" cy="28" r="10" fill="none" stroke="var(--brass)" strokeWidth="2" /><path d="M139 28v-6M139 28l5 2" stroke="var(--brass)" strokeWidth="2" strokeLinecap="round" />
        <text x="48" y="104" className="mono" fontSize="10" fill="var(--ink-2)">held. nobody here can open it</text>
      </g>)}
      {kind === "land" && (<g>
        <rect x="36" y="16" width="64" height="92" rx="10" fill="var(--ink)" />
        <rect x="42" y="26" width="52" height="70" rx="4" fill="color-mix(in oklab, var(--fiber-glow) 35%, var(--paper))" />
        <rect x="52" y="48" width="32" height="20" rx="2" fill="var(--paper)" stroke="var(--ink)" /><path d="M53 49l15 10 15-10" fill="none" stroke="var(--ink)" />
        <g transform="translate(160 60) rotate(-4)"><rect x="-50" y="-16" width="100" height="32" rx="6" fill="none" stroke="var(--fiber)" strokeWidth="2.5" /><text textAnchor="middle" y="5" className="mono" fontSize="12" fontWeight="600" letterSpacing="2" fill="var(--fiber)">DELIVERED</text></g>
      </g>)}
    </svg>
  );
}

export default function Home() {
  const cf = FACTS.counterfactual as { plainDelivered?: number; restanteDelivered?: number; sends?: number } | null;
  const probes = FACTS.probes as { plainSendToOffPhone?: { error?: string; ms?: number }; measuredExpiryMinusRequestedMs?: number; leg1SettleMs?: number } | null;
  return (
    <>
      <SmoothScroll />
      {/* HERO: the scene sits behind the headline on wide screens and under it on small ones */}
      <section className="relative overflow-hidden">
        <div aria-hidden className="dot-field pointer-events-none absolute inset-0 opacity-50 [mask-image:linear-gradient(180deg,black,transparent_85%)]" />
        <div className="absolute inset-y-0 right-0 hidden w-full xl:block" data-hero-scene><PostOffice /></div>
        <div aria-hidden className="hero-fade pointer-events-none absolute inset-0 hidden xl:block" />
        <div className="relative mx-auto flex max-w-[1280px] flex-col justify-center px-5 pb-12 pt-8 md:px-8 xl:min-h-[calc(100svh-104px)] xl:pb-16 xl:pt-6">
          <div className="relative z-10 max-w-[560px] xl:max-w-[600px]" data-hero-copy>
            <p className="label mb-6 flex items-center gap-2"><span className="dot live-dot" aria-hidden />Fiber Network · Poste restante for money</p>
            <h1 className="display text-[52px] sm:text-[64px] lg:text-[76px] xl:text-[84px]">
              Send money to a phone that&apos;s <em className="italic" style={{ color: "var(--fiber)" }}>switched off.</em>
            </h1>
            <p className="mt-6 max-w-[46ch] text-[18px] text-ink-2">
              It is payday in Lagos and her mother&apos;s phone went dark with the grid. Restante holds the payment at a Fiber node like a letter at the post office counter. It lands the moment her phone wakes, and comes back to you if it never does.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/try" className="btn btn-primary" data-primary>Try it in 60 seconds</Link>
              {FILM ? <a href={FILM} className="btn btn-ghost" data-primary>Watch the film</a> : <Link href="/proof" className="btn btn-ghost" data-primary>See the proof</Link>}
            </div>
            <div className="mt-10"><LiveRecord /></div>
          </div>
        </div>
        <div className="relative mx-auto max-w-[900px] px-3 pb-6 xl:hidden"><PostOffice crop /></div>
      </section>
      <Ticker />
      <div className="mx-auto max-w-[1200px] px-5 pt-10 md:px-8"><StatRow /></div>

      {/* 01 PROBLEM */}
      <Section n="01" id="problem" kicker="The problem" title={<>A payment network needs <em>both</em> phones on. Hers is off.</>}>
        <div className="grid gap-10 lg:grid-cols-[1fr_1.2fr]">
          <Reveal className="space-y-4 text-[18px]">
            <p>7:40 pm, payday. Ifeoma, a nurse in Lagos, sends money for her mother&apos;s market stock.</p>
            <p>Her mother lives outside Nsukka. Her phone has been off since the evening outage.</p>
            <p>On a payment channel network the payment simply fails, because the receiver must be online when it arrives.</p>
            <p className="text-ink-2">With a bank, her mother has no account. With cash, a cousin travels.</p>
            <div className="pt-4"><PowerDay /></div>
          </Reveal>
          <Reveal delay={0.1}>
            <div className="card overflow-hidden !p-0">
              <table className="w-full text-left text-[14.5px]">
                <caption className="label px-5 pb-1 pt-4 text-left">Sourced, with links</caption>
                <tbody>
                  {MARKET.map((m) => (
                    <tr key={m.claim} className="border-t rule align-top">
                      <td className="display w-[30%] px-5 py-3 text-[26px] leading-tight">{m.value}</td>
                      <td className="px-5 py-3">{m.claim}<br /><a className="text-[12.5px] text-ink-2 underline" href={m.url}>{m.source}</a></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Reveal>
        </div>
      </Section>

      {/* 02 HOW */}
      <Section n="02" id="how" kicker="How it works" title="Three things happen. Nobody in between can take the money.">
        <div className="relative grid gap-5 md:grid-cols-3">
          <div aria-hidden className="journey absolute left-[8%] right-[8%] top-[86px] hidden h-[2px] md:block" />
          {[
            { k: "key" as const, t: "Her phone keeps the key", b: "Her phone makes a secret and sends only its fingerprint. The money can only be opened by that secret." },
            { k: "hold" as const, t: "The post office holds it", b: "You pay now. The payment waits, locked, at a Fiber node. The receipt shows the exact time it comes back if she stays offline." },
            { k: "land" as const, t: "Her phone wakes, it lands", b: "When her phone comes back, the post office forwards it on the same lock. Her phone opens it, and that opening is what pays the post office." },
          ].map((c, i) => (
            <Reveal key={c.t} delay={i * 0.08}><GlowCard className="h-full"><Vignette kind={c.k} /><p className="mono mb-2 text-[12px] text-ink-2">0{i + 1}</p><h3 className="display text-[28px]">{c.t}</h3><p className="mt-2 text-ink-2">{c.b}</p></GlowCard></Reveal>
          ))}
        </div>
      </Section>

      {/* 03 CLOCK */}
      <Section n="03" id="clock" kicker="The return clock" title={<>How long it can wait is read off the <em>channel</em>, not the invoice.</>}>
        <div className="grid items-center gap-10 lg:grid-cols-[360px_1fr]">
          <Reveal><ClockDial /></Reveal>
          <Reveal delay={0.1} className="space-y-5">
            <p className="text-[18px]">A held Fiber payment can wait for days, but not forever. The receiving node gives it back about 161 minutes before the expiry the route set. So the post office reads that expiry off its own channel the moment the money arrives, and works backwards.</p>
            <pre tabIndex={0} role="region" aria-label="Scrollable content" className="card mono overflow-x-auto !rounded-[12px] p-4 text-[13px] leading-[1.7]">{`last_dispatch = tlc_expiry - 161 min (fail-back)
                           - 79 min  (time for her phone to open it)
                           - 15 min  (safety)
returns_at    = min(your chosen wait, last_dispatch)`}</pre>
            <ul className="grid gap-3 sm:grid-cols-3">
              <li className="card p-4"><p className="label !text-[10.5px]">Measured expiry vs asked</p><p className="display text-[28px]">+{Math.round((probes?.measuredExpiryMinusRequestedMs ?? 0) / 3.6e6)} h</p><p className="text-[13px] text-ink-2">the route adds its hop delta</p></li>
              <li className="card p-4"><p className="label !text-[10.5px]">Phone opens to leg 1 settled</p><p className="display text-[28px]">{probes?.leg1SettleMs ?? "..."} ms</p><p className="text-[13px] text-ink-2">same secret, second lock</p></li>
              <li className="card p-4"><p className="label !text-[10.5px]">Plain send to an off phone</p><p className="display text-[28px]">fails</p><p className="mono text-[11.5px] text-ink-2">{probes?.plainSendToOffPhone?.error?.replace(/^.*PathFind error: /, "") ?? "no path found"} in {probes?.plainSendToOffPhone?.ms ?? "..."} ms</p></li>
            </ul>
          </Reveal>
        </div>
      </Section>

      {/* 04 LIVE */}
      <Section n="04" id="live" kicker="Live post office" title="Every waiting payment is a lit pigeonhole.">
        <Reveal><Pigeonholes compact /></Reveal>
        <Reveal className="mt-6"><Link className="btn btn-ghost" href="/post-office">Open the post office</Link></Reveal>
      </Section>

      {/* 05 PROOF */}
      <Section n="05" id="proof" kicker="Proof" title="Same sends, phone off. Plain Fiber delivers none. Restante delivers them on wake.">
        <div className="grid gap-5 md:grid-cols-2">
          <Reveal><div className="card p-6"><p className="label">Plain send, phone off</p><p className="display mt-2 text-[72px] leading-none" style={{ color: "var(--postmark)" }}>{cf?.plainDelivered ?? 0}<span className="text-[28px] text-ink-2"> / {cf?.sends ?? 20}</span></p><p className="mt-2 text-ink-2">This zero is the point: on its own, a payment channel network cannot reach a phone that is off. Every one failed with the node&apos;s own error, <span className="mono text-[13px]">no path found</span>.</p></div></Reveal>
          <Reveal delay={0.08}><div className="card p-6" style={{ boxShadow: "var(--glow)" }}><p className="label">Restante, phone off</p><p className="display mt-2 text-[72px] leading-none" style={{ color: "var(--fiber)" }}><CountUp to={cf?.restanteDelivered ?? 0} /><span className="text-[28px] text-ink-2"> / {cf?.sends ?? 20}</span></p><p className="mt-2 text-ink-2">The same twenty, to the same switched-off phone: held at the post office, all delivered within {((FACTS.counterfactual as { wakeToAllSettledMs?: number } | null)?.wakeToAllSettledMs ?? 0) / 1000} s of it waking.</p></div></Reveal>
        </div>
        <Reveal className="mt-6 flex flex-wrap gap-3"><Link className="btn btn-ghost" href="/proof">Every run, with explorer links</Link><Link className="btn btn-ghost" href="/verify">Verify one yourself</Link></Reveal>
      </Section>

      {/* 06 BUSINESS */}
      <Section n="06" id="business" kicker="Business" title="A fee only when it lands. Returned money costs nothing.">
        <div className="grid gap-5 md:grid-cols-3">
          {[
            { t: "0.5% on delivery", b: "The sender pays the fee only if the money reaches the phone. A return is free, so a dark phone is never the sender's loss." },
            { t: "Counters run by agents", b: "POS agents and phone-charging kiosks already serve offline villages. They run post office nodes and earn the fee." },
            { t: "Nigeria first, then 3T Indonesia", b: "City-to-village and diaspora senders first; then remote regions through agent networks; then any Fiber wallet as a partner." },
          ].map((c, i) => <Reveal key={c.t} delay={i * 0.06}><GlowCard className="h-full"><h3 className="display text-[28px]">{c.t}</h3><p className="mt-2 text-ink-2">{c.b}</p></GlowCard></Reveal>)}
        </div>
        <Reveal className="mt-6"><Link className="btn btn-ghost" href="/business">Market, model and roadmap</Link></Reveal>
      </Section>

      {/* 07 REAL */}
      <Section n="07" id="real" kicker="What is real" title="What runs for real, and what this build does not do yet.">
        <Reveal>
          <div tabIndex={0} role="region" aria-label="Scrollable content" className="card overflow-x-auto !p-0">
            <table className="w-full min-w-[560px] text-left text-[14.5px]">
              <thead><tr className="label"><th className="px-5 py-3 font-normal">Part</th><th className="px-5 py-3 font-normal">Status</th><th className="px-5 py-3 font-normal">Detail</th></tr></thead>
              <tbody>{REAL_TABLE.map((r) => (
                <tr key={r.part} className="border-t rule align-top"><td className="px-5 py-3 font-medium">{r.part}</td>
                  <td className="px-5 py-3"><span className="chip" style={{ color: r.status === "Real" ? "var(--fiber)" : r.status === "Not built" ? "var(--postmark)" : "var(--brass)" }}>{r.status}</span></td>
                  <td className="px-5 py-3 text-ink-2">{r.detail}</td></tr>
              ))}</tbody>
            </table>
          </div>
        </Reveal>
      </Section>

      {/* CLOSE */}
      <section className="mx-auto max-w-[1200px] px-5 pt-24 md:px-8">
        <Reveal>
          <div className="relative overflow-hidden rounded-[28px] px-6 py-14 text-center md:px-16 md:py-20" style={{ background: "#0B1B3A", color: "#F3EFE6" }}>
            <div aria-hidden className="pointer-events-none absolute inset-0 opacity-60" style={{ background: "radial-gradient(600px 300px at 50% 120%, color-mix(in oklab, #2EF2D0 30%, transparent), transparent)" }} />
            <div aria-hidden className="pointer-events-none absolute inset-0 opacity-[.15]" style={{ backgroundImage: "radial-gradient(#F3EFE6 1px, transparent 1.2px)", backgroundSize: "22px 22px" }} />
            <p className="mono relative text-[12px] uppercase tracking-[.14em]" style={{ color: "#2EF2D0" }}>Testnet · no wallet needed</p>
            <h2 className="display relative mx-auto mt-4 max-w-[20ch] text-[40px] md:text-[60px]">Switch a phone off. Send it money. Switch it back on.</h2>
            <p className="relative mx-auto mt-4 max-w-[52ch] text-[17px]" style={{ color: "#C9CFDA" }}>Sixty seconds, real Fiber nodes, a real stopped phone node. Or recall it and watch it come back.</p>
            <div className="relative mt-8 flex flex-wrap justify-center gap-3">
              <Link href="/try" className="btn" style={{ background: "#2EF2D0", color: "#0B1B3A" }}>Try it in 60 seconds</Link>
              <Link href="/verify" className="btn" style={{ border: "1px solid color-mix(in oklab, #F3EFE6 30%, transparent)", color: "#F3EFE6" }}>Verify a delivery</Link>
            </div>
          </div>
        </Reveal>
      </section>
    </>
  );
}