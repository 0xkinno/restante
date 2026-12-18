"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Wordmark } from "./Mark";
import { api, fmtCkb } from "@/lib/api";

const LINKS = [
  { href: "/#how", label: "How it works" },
  { href: "/post-office", label: "Post office" },
  { href: "/proof", label: "Proof" },
  { href: "/business", label: "Business" },
  { href: (process.env.NEXT_PUBLIC_REPO_URL ?? "https://github.com/0xkinno/restante") + "#readme", label: "Docs" },
];

export function PowerIcon({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden>
      <path d="M12 3v8" /><path d="M6.4 6.6a8 8 0 1 0 11.2 0" />
    </svg>
  );
}

function ThemeToggle() {
  const [dark, setDark] = useState(false);
  useEffect(() => setDark(document.documentElement.dataset.theme === "dark"), []);
  const flip = () => {
    const next = dark ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    try { localStorage.setItem("restante-theme", next); } catch { /* ignore */ }
    setDark(!dark);
  };
  return (
    <button onClick={flip} className="btn btn-ghost !h-11 !w-11 !min-h-0 !p-0" aria-label={dark ? "Switch to paper theme" : "Switch to night theme"}>
      {dark ? (
        <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden><circle cx="12" cy="12" r="4.5" /><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></svg>
      ) : (
        <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden><path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5Z" /></svg>
      )}
    </button>
  );
}

/** The demo sender wallet: Ifeoma's node. Opening it reads her real channel balance from the post office. */
function WalletChip() {
  const [open, setOpen] = useState(false);
  const [bal, setBal] = useState<number | null>(null);
  useEffect(() => { try { setOpen(localStorage.getItem("restante-wallet") === "ifeoma"); } catch { /* ignore */ } }, []);
  useEffect(() => {
    if (!open) return;
    let alive = true;
    const load = () => api<{ channels: { peer: string; remoteCkb: string }[] }>("/channels")
      .then((r) => { const c = r.channels.find((x) => x.peer === "ifeoma"); if (alive && c) setBal(Number(c.remoteCkb)); })
      .catch(() => undefined);
    load();
    const t = setInterval(load, 15_000);
    return () => { alive = false; clearInterval(t); };
  }, [open]);
  const set = (v: boolean) => { setOpen(v); try { v ? localStorage.setItem("restante-wallet", "ifeoma") : localStorage.removeItem("restante-wallet"); } catch { /* ignore */ } };
  if (!open) return <button className="btn btn-ghost !min-h-11 !px-3 text-[14px]" onClick={() => set(true)}>Open wallet</button>;
  return (
    <span className="inline-flex items-center gap-1">
      <span className="chip !normal-case !tracking-normal !text-[13px] !text-ink" title="Demo sender wallet: Ifeoma's Fiber node on testnet">
        <span className="dot live-dot" aria-hidden /> Ifeoma · {bal == null ? "..." : `${fmtCkb(bal)} CKB`}
      </span>
      <button onClick={() => set(false)} className="btn btn-ghost !h-11 !w-11 !min-h-0 !p-0 text-postmark" aria-label="Disconnect wallet"><PowerIcon /></button>
    </span>
  );
}

export function Nav() {
  const [sheet, setSheet] = useState(false);
  const path = usePathname();
  useEffect(() => setSheet(false), [path]);
  return (
    <header className="sticky top-0 z-50 px-3 pt-3 md:px-6">
      <nav aria-label="Main" className="mx-auto flex max-w-[1200px] items-center justify-between gap-3 rounded-[14px] border rule px-3 py-1.5 backdrop-blur-md md:px-4"
        style={{ background: "color-mix(in oklab, var(--paper) 78%, transparent)", boxShadow: "var(--shadow)" }}>
        <Link href="/" aria-label="Restante home" className="flex min-h-11 items-center"><Wordmark /></Link>
        <div className="hidden items-center gap-1 lg:flex">
          {LINKS.map((l) => (
            <Link key={l.label} href={l.href} className="flex min-h-11 items-center rounded-lg px-3 text-[14.5px] text-ink-2 transition-colors hover:text-ink">{l.label}</Link>
          ))}
        </div>
        <div className="hidden items-center gap-2 lg:flex">
          <span className="chip"><span className="dot" style={{ color: "var(--fiber)" }} aria-hidden />Testnet</span>
          <WalletChip />
          <ThemeToggle />
        </div>
        <div className="flex items-center gap-1 lg:hidden">
          <ThemeToggle />
          <button className="btn btn-ghost !h-11 !w-11 !min-h-0 !p-0" aria-expanded={sheet} aria-controls="nav-sheet" aria-label="Menu" onClick={() => setSheet((v) => !v)}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>{sheet ? <path d="M6 6l12 12M18 6 6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}</svg>
          </button>
        </div>
      </nav>
      <AnimatePresence>
        {sheet && (
          <motion.div id="nav-sheet" initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }}
            className="mx-auto mt-2 max-w-[1200px] rounded-[14px] border rule p-3 lg:hidden" style={{ background: "var(--paper)", boxShadow: "var(--shadow)" }}>
            {LINKS.map((l) => <Link key={l.label} href={l.href} className="flex min-h-12 items-center rounded-lg px-3 text-[16px]">{l.label}</Link>)}
            <div className="mt-2 flex flex-wrap items-center gap-2 border-t rule px-2 pt-3">
              <span className="chip"><span className="dot" style={{ color: "var(--fiber)" }} aria-hidden />Testnet</span>
              <WalletChip />
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
