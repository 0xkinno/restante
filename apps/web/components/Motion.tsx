"use client";
import { motion, useMotionTemplate, useMotionValue, useReducedMotion } from "framer-motion";
import { useEffect } from "react";

export function GlowCard({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  const x = useMotionValue(-400), y = useMotionValue(-400);
  const reduce = useReducedMotion();
  const bg = useMotionTemplate`radial-gradient(360px circle at ${x}px ${y}px, color-mix(in oklab, var(--fiber-glow) 20%, transparent), transparent 70%)`;
  return (
    <motion.div
      onMouseMove={(e) => { const r = e.currentTarget.getBoundingClientRect(); x.set(e.clientX - r.left); y.set(e.clientY - r.top); }}
      onMouseLeave={() => { x.set(-400); y.set(-400); }}
      whileHover={reduce ? undefined : { y: -4 }}
      transition={{ type: "spring", stiffness: 300, damping: 26 }}
      className={`card relative overflow-hidden p-6 ${className}`}
    >
      <motion.div aria-hidden className="pointer-events-none absolute inset-0" style={{ background: bg }} />
      <div className="relative">{children}</div>
    </motion.div>
  );
}

export function Reveal({ children, className = "", delay = 0 }: { children: React.ReactNode; className?: string; delay?: number }) {
  const reduce = useReducedMotion();
  return (
    <motion.div className={className} initial={{ opacity: 0, y: 24 }} animate={reduce ? { opacity: 1, y: 0 } : undefined} whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-60px" }} transition={{ duration: 0.5, delay, ease: [0.22, 1, 0.36, 1] }}>
      {children}
    </motion.div>
  );
}

/** The signature motion: the postmark lands. Used once per delivery. */
export function Stamp({ kind, at }: { kind: "delivered" | "returned"; at?: string }) {
  const reduce = useReducedMotion();
  const color = kind === "delivered" ? "var(--fiber)" : "var(--postmark)";
  return (
    <motion.div
      role="status"
      initial={reduce ? false : { scale: 1.4, rotate: -8, opacity: 0, filter: "blur(2px)" }}
      animate={{ scale: 1, rotate: -3, opacity: 1, filter: "blur(0px)" }}
      transition={{ type: "spring", stiffness: 420, damping: 22, duration: 0.26 }}
      className="inline-flex flex-col items-center rounded-[10px] px-3 py-1.5 mono"
      style={{ color, border: `2.5px solid ${color}`, boxShadow: `inset 0 0 0 2px color-mix(in oklab, ${color} 25%, transparent)` }}
    >
      <span className="text-[15px] font-semibold tracking-[.16em]">{kind === "delivered" ? "DELIVERED" : "RETURNED TO SENDER"}</span>
      {at && <span className="text-[10.5px] tracking-[.12em]">{at}</span>}
    </motion.div>
  );
}

export function SmoothScroll() {
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let raf = 0; let lenis: { raf: (t: number) => void; destroy: () => void } | null = null;
    import("lenis").then(({ default: Lenis }) => {
      lenis = new Lenis({ duration: 1.05, smoothWheel: true }) as never;
      const loop = (t: number) => { lenis?.raf(t); raf = requestAnimationFrame(loop); };
      raf = requestAnimationFrame(loop);
    });
    return () => { cancelAnimationFrame(raf); lenis?.destroy(); };
  }, []);
  return null;
}
