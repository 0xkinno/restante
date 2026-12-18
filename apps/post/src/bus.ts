// A small in-process event bus for server-sent events (/events). Every event also lands in a ring buffer so a
// client that polls (or reconnects) can catch up with ?since=.
export interface BusEvent { type: string; at: number; seq?: number; [k: string]: unknown }

class Bus {
  private seq = 0;
  private ring: BusEvent[] = [];
  private subs = new Set<(e: BusEvent) => void>();
  emit(e: BusEvent) {
    const ev = { ...e, seq: ++this.seq };
    this.ring.push(ev);
    if (this.ring.length > 500) this.ring.shift();
    for (const s of this.subs) { try { s(ev); } catch { /* subscriber gone */ } }
  }
  since(seq: number, filter?: (e: BusEvent) => boolean) {
    return this.ring.filter((e) => (e.seq ?? 0) > seq && (!filter || filter(e)));
  }
  subscribe(fn: (e: BusEvent) => void) { this.subs.add(fn); return () => this.subs.delete(fn); }
  get last() { return this.seq; }
}
export const bus = new Bus();
