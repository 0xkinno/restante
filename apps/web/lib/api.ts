// Client for the post office API. Server-sent events when available, polling as the fallback.
export const API = (process.env.NEXT_PUBLIC_API_URL ?? "http://127.0.0.1:8790").replace(/\/+$/, "");

export interface TimelineEntry { state: string; at: number; note?: string }
export interface DeliveryView {
  recallKey?: string;
  id: string; hash: string; phoneId: string; phone: string; phoneNode: string; sender: string;
  amountCkb: string; feeCkb: string; feeCharged: boolean; state: string; reason: string | null;
  waitMs: number; waitUntil: number; returnAt: number | null; lastDispatchAt: number | null; boundBy: string | null;
  leg1TlcExpiry: number | null; failBackAt: number | null; leg1Invoice: string | null;
  createdAt: number; wokeAt: number | null; deliveredAt: number | null; wakeToLandedMs: number | null;
  preimage: string | null; timeline: TimelineEntry[]; lastError: string | null;
}
export interface Stats {
  since: number; network: string; deliveries: number; delivered: number; returned: number; returnedByClock: number;
  recalled: number; refusedLate: number; unpaid: number; waiting: number; lost: number; deliveredLate: number;
  wakeToLandedMs: { p50: number | null; p95: number | null; n: number };
  fiberCalls: { total: number; byMethod: { method: string; c: number; ok: number }[] };
  last: DeliveryView | null; lastDelivered: DeliveryView | null; feeBps: number;
}
export interface PhoneView { id: string; node: string; label: string; on: boolean; online: boolean; wantsOn: boolean; slotsLeft: number; powering: boolean; link: { outboundCkb: number | null; channel: string | null } }
export interface BusEvent { type: string; at: number; seq: number; step?: string; node?: string; on?: boolean; done?: boolean; error?: boolean; ms?: number; id?: string; kind?: string; state?: string; phoneId?: string }

export class ApiError extends Error { constructor(public status: number, message: string) { super(message); } }

export async function api<T>(path: string, body?: unknown, init?: RequestInit): Promise<T> {
  const r = await fetch(API + path, {
    method: body === undefined ? "GET" : "POST",
    headers: body === undefined ? undefined : { "content-type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
    cache: "no-store",
    ...init,
  });
  let j: unknown = null;
  try { j = await r.json(); } catch { /* empty */ }
  if (!r.ok) throw new ApiError(r.status, (j as { error?: string } | null)?.error ?? `request failed (${r.status})`);
  return j as T;
}

/** Subscribe to post office events. Falls back to polling every 1.5 s if the stream cannot open. */
export function subscribe(params: { phone?: string }, onEvent: (e: BusEvent) => void): () => void {
  let closed = false; let since = 0; let es: EventSource | null = null; let timer: ReturnType<typeof setTimeout> | null = null;
  const q = params.phone ? `&phone=${encodeURIComponent(params.phone)}` : "";
  const poll = async () => {
    if (closed) return;
    try {
      const r = await api<{ last: number; events: BusEvent[] }>(`/events?format=json&since=${since}${q}`);
      if (!since) since = r.last;
      for (const e of r.events) { since = Math.max(since, e.seq); onEvent(e); }
    } catch { /* keep polling */ }
    timer = setTimeout(poll, 1500);
  };
  try {
    es = new EventSource(`${API}/events?${q.slice(1)}`);
    let opened = false;
    es.onopen = () => { opened = true; };
    es.onmessage = (m) => { try { const e = JSON.parse(m.data) as BusEvent; since = Math.max(since, e.seq); onEvent(e); } catch { /* ignore */ } };
    es.onerror = () => { if (!opened || es?.readyState === EventSource.CLOSED) { es?.close(); es = null; if (!timer) poll(); } };
  } catch { poll(); }
  return () => { closed = true; es?.close(); if (timer) clearTimeout(timer); };
}

export const fmtCkb = (s: string | number) => Number(s).toLocaleString("en-US", { maximumFractionDigits: 2 });
export function fmtWhen(ms: number | null | undefined, opts: Intl.DateTimeFormatOptions = { weekday: "short", hour: "2-digit", minute: "2-digit" }) {
  if (!ms) return "...";
  return new Date(ms).toLocaleString("en-GB", opts);
}
export function fmtDur(ms: number | null | undefined) {
  if (ms == null) return "...";
  const s = Math.max(0, Math.round(ms / 1000));
  if (s < 90) return `${s} s`;
  const m = Math.round(s / 60);
  if (m < 90) return `${m} min`;
  const h = Math.floor(m / 60), mm = m % 60;
  if (h < 48) return `${h} h${mm ? ` ${mm} min` : ""}`;
  return `${Math.round(h / 24)} days`;
}
export function plainState(d: Pick<DeliveryView, "state" | "reason">): { word: string; tone: "fiber" | "brass" | "postmark" | "ink" } {
  switch (d.state) {
    case "Addressed": return { word: "Paying in", tone: "ink" };
    case "Deferred": return { word: "Waiting for the phone", tone: "brass" };
    case "Dispatching": case "InFlight": return { word: "Arriving", tone: "fiber" };
    case "SettlingUpstream": return { word: "Opening", tone: "fiber" };
    case "Succeeded": return { word: "Delivered", tone: "fiber" };
    case "Failed": return d.reason === "recall" ? { word: "Recalled", tone: "postmark" } : d.reason === "unpaid" || d.reason === "permanent" ? { word: "Not sent", tone: "ink" } : { word: "Returned to sender", tone: "postmark" };
    default: return { word: d.state, tone: "ink" };
  }
}
