"use client";
import { animate, motion, useInView, useReducedMotion } from "framer-motion";
import { useEffect, useRef, useState } from "react";
import { useStats } from "@/components/Live";
import { fmtDur } from "@/lib/api";
import FACTS from "@/lib/facts.json";

/** A number that counts up once, when it scrolls into view. */
export function CountUp({ to, className = "", style }: { to: number; className?: string; style?: React.CSSProperties }) {
  const ref = useRef<HTMLSpanElement>(null);
  const seen = useInView(ref, { once: true, margin: "-40px" });
  const reduce = useReducedMotion();
  const [v, setV] = useState(0); // same first paint on server and client; the effect sets the final value
  useEffect(() => {
    if (!seen) return;
    if (reduce) { setV(to); return; }
    const c = animate(0, to, { duration: 1.1, ease: [0.22, 1, 0.36, 1], onUpdate: (n) => setV(Math.round(n)) });
    return () => c.stop();
  }, [seen, to, reduce]);
  return <span ref={ref} className={className} style={style}>{v.toLocaleString()}</span>;
}

/** The running strip under the hero: real totals from the post office, recorded or live. */
export function Ticker() {
  const { stats, live } = useStats();
  const cf = FACTS.counterfactual as { plainDelivered: number; restanteDelivered: number; sends: number } | null;
  const items = [
    `${stats.delivered.toLocaleString()} delivered to phones that were off`,
    `${stats.lost} lost`,
    `${fmtDur(stats.wakeToLandedMs.p50)} median, wake to landed`,
    cf ? `plain Fiber ${cf.plainDelivered} of ${cf.sends}, Restante ${cf.restanteDelivered} of ${cf.sends}` : "",
    `${stats.returned.toLocaleString()} returned to the sender on time`,
    `${stats.fiberCalls.total.toLocaleString()} Fiber RPC calls`,
    "fnn v0.10.1 · testnet",
    live ? "live now" : "recorded snapshot",
  ].filter(Boolean);
  const row = (k: string) => (
    <div key={k} className="flex shrink-0 items-center gap-8 pr-8" aria-hidden={k === "b"}>
      {items.map((t, i) => (
        <span key={i} className="mono flex items-center gap-8 whitespace-nowrap text-[12.5px] uppercase tracking-[.14em] text-ink-2">
          {t}<span className="inline-block h-1.5 w-1.5 rotate-45" style={{ background: i % 2 ? "var(--brass-glow)" : "var(--fiber-glow)" }} />
        </span>
      ))}
    </div>
  );
  return (
    <div className="ticker relative overflow-hidden border-y rule py-4" style={{ background: "color-mix(in oklab, var(--paper-2) 60%, var(--paper))" }}>
      <div className="ticker-track flex w-max">{row("a")}{row("b")}</div>
    </div>
  );
}

/** One day of grid supply for a Band D feeder: lit hours are when her phone can charge and be reached. */
export function PowerDay() {
  // NERC Band D: at least 8 hours a day. The replay uses 06-10 and 18-22.
  const on = (h: number) => (h >= 6 && h < 10) || (h >= 18 && h < 22);
  const reduce = useReducedMotion();
  return (
    <figure className="card p-5">
      <figcaption className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
        <span className="label">A Band D day in Nsukka</span>
        <span className="mono text-[12px] text-ink-2">8 of 24 hours with grid power</span>
      </figcaption>
      <ol className="grid grid-cols-12 gap-1.5 sm:grid-cols-24" aria-label="Hours with grid power: 06 to 10 and 18 to 22">
        {Array.from({ length: 24 }, (_, h) => (
          <motion.li key={h} initial={reduce ? false : { opacity: 0, scaleY: 0.4 }} whileInView={{ opacity: 1, scaleY: 1 }} viewport={{ once: true }}
            transition={{ delay: h * 0.025, duration: 0.35 }}
            className="relative h-14 origin-bottom rounded-[5px]"
            style={{ background: on(h) ? "linear-gradient(180deg, var(--brass-glow), color-mix(in oklab, var(--brass-glow) 55%, var(--paper-2)))" : "var(--paper-2)", border: "1px solid var(--rule)" }}>
            {h === 19 && <span className="absolute -top-2 left-1/2 h-2 w-px -translate-x-1/2 -translate-y-full" style={{ background: "var(--postmark)" }} aria-hidden />}
          </motion.li>
        ))}
      </ol>
      <div className="mono mt-2 grid grid-cols-4 text-[11px] text-ink-2"><span>00</span><span>06</span><span>12</span><span className="text-right">23</span></div>
      <p className="mt-4 text-[14.5px] text-ink-2">Her phone is reachable for a few hours, at times nobody can predict from Lagos. Restante does not need to know when: the money waits, and lands inside whichever window comes first.</p>
    </figure>
  );
}
