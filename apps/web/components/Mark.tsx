// The postmark ring: two concentric circles, wavy cancellation lines, one fiber dot.
export function Mark({ size = 28, title = "Restante" }: { size?: number; title?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" fill="none" role="img" aria-label={title}>
      <circle cx="32" cy="32" r="27" stroke="var(--ink)" strokeWidth="3" />
      <circle cx="32" cy="32" r="19" stroke="var(--ink)" strokeWidth="2" />
      <path d="M8 26c5-3.5 10 3.5 15 0s10 3.5 15 0 10 3.5 15 0M8 32c5-3.5 10 3.5 15 0s10 3.5 15 0 10 3.5 15 0M8 38c5-3.5 10 3.5 15 0s10 3.5 15 0 10 3.5 15 0" stroke="var(--ink)" strokeWidth="2" strokeLinecap="round" opacity=".5" />
      <circle cx="47" cy="17" r="5" fill="var(--fiber-glow)" />
    </svg>
  );
}
export function Wordmark() {
  return (
    <span className="inline-flex items-center gap-2">
      <Mark size={26} />
      <span className="display text-[24px] leading-none tracking-tight">Restante</span>
    </span>
  );
}
