// Supply-band replay. The phone follows a grid supply schedule; time is compressed so 1 hour plays as 1 minute.
// Day 1: Band D style, supply 06-10 and 18-22 (8 h). Day 2: no supply (a grid collapse day).
// Day 3: supply 07-15. Day 4: supply 06-10. The phone is on only while there is supply.
// Each send waits 12 h or 24 h (compressed). The model says: delivered if the phone is on at some point
// inside [sentAt, sentAt + wait), else returned at sentAt + wait. Raw output: runs/replay-*.json
import { api, newPhone, power, writeRun, sleep } from "../lib.ts";

const NODE = process.env.PHONE ?? "guest1";
const H = Number(process.env.HOUR_MS ?? 60_000); // one compressed hour
const N = Number(process.env.N ?? 42);
const WINDOWS: [number, number][] = [[6, 10], [18, 22], [24 + 0, 24 + 0], [48 + 7, 48 + 15], [72 + 6, 72 + 10]].filter(([a, b]) => b > a) as [number, number][];
const supply = (h: number) => WINDOWS.some(([a, b]) => h >= a && h < b);
const sends = Array.from({ length: N }, (_, i) => ({ at: +(i * (70 / N)).toFixed(2), waitH: i % 2 ? 24 : 12 }));
// Delivered if the phone has power for at least MIN_OVERLAP_H inside [sentAt, sentAt + wait): a wake plus a
// delivery takes seconds, so a few seconds of overlap is not a fair expectation.
const MIN_OVERLAP_H = 0.5;
const model = (at: number, w: number) => (WINDOWS.some(([a, b]) => Math.min(b, at + w) - Math.max(a, at) >= MIN_OVERLAP_H) ? "Succeeded" : "Failed");

const phone = await newPhone(NODE, N + 5);
if (phone.node !== NODE) throw new Error(`expected ${NODE}, got ${phone.node}`);
await power(phone.id, false);
const t0 = Date.now();
const hourNow = () => (Date.now() - t0) / H;
const log: any[] = [];
const sent: { i: number; id: string; hash: string; at: number; waitH: number; sentAtMs: number; expect: string }[] = [];
let on = false, toggling = false, stop = false;

// The phone: open any envelope that reached it while it is on.
const opener = (async () => {
  const busy = new Set<string>();
  while (!stop) {
    if (on) {
      for (const s of sent) {
        if (busy.has(s.id)) continue;
        const d = await api(`/deliveries/${s.id}`).catch(() => null);
        if (d?.state === "InFlight") {
          busy.add(s.id);
          api(`/deliveries/${s.id}/release`, { preimage: phone.secretFor(s.hash) }).catch(() => undefined).finally(() => busy.delete(s.id));
        }
      }
    }
    await sleep(1500);
  }
})();

// The grid.
const grid = (async () => {
  while (!stop) {
    const want = supply(hourNow());
    if (want !== on && !toggling) {
      toggling = true;
      log.push({ h: +hourNow().toFixed(2), power: want });
      console.log(`h${hourNow().toFixed(1)} power ${want ? "on" : "off"}`);
      on = want;
      await power(phone.id, want, 180_000).catch((e) => log.push({ h: hourNow(), error: (e as Error).message }));
      toggling = false;
    }
    await sleep(1000);
  }
})();

// The senders.
for (const [i, s] of sends.entries()) {
  const wait = t0 + s.at * H - Date.now();
  if (wait > 0) await sleep(wait);
  try {
    const d = await api("/deliveries", { phoneId: phone.id, amountCkb: "1", waitMinutes: (s.waitH * H) / 60_000, from: i % 3 ? "ifeoma" : "sender2", tag: "replay" });
    sent.push({ i, id: d.id, hash: d.hash, at: s.at, waitH: s.waitH, sentAtMs: Date.now(), expect: model(hourNow(), s.waitH) });
    console.log(`h${hourNow().toFixed(1)} send ${i} ${d.id} wait ${s.waitH}h expect ${model(hourNow(), s.waitH)}`);
  } catch (e) { log.push({ h: hourNow(), sendError: (e as Error).message }); console.log("send error", (e as Error).message); }
}

// Wait until every send is final, or 10 compressed hours past its return time.
const finals = new Map<string, any>();
for (;;) {
  for (const s of sent) if (!finals.has(s.id)) {
    const d = await api(`/deliveries/${s.id}`);
    if (d.state === "Succeeded" || d.state === "Failed") finals.set(s.id, d);
  }
  const lastDue = Math.max(...sent.map((s) => s.sentAtMs + s.waitH * H));
  if (finals.size === sent.length || Date.now() > lastDue + 10 * H) break;
  await sleep(3000);
}
stop = true; await Promise.allSettled([opener, grid]);

const rows = sent.map((s) => {
  const d = finals.get(s.id);
  const finalAt = d ? Math.max(...d.timeline.map((t: any) => t.at)) : null;
  return { i: s.i, id: s.id, sentAtH: s.at, waitH: s.waitH, expect: s.expect, state: d?.state ?? "open", reason: d?.reason ?? null,
    returnAt: d?.returnAt ?? null, finalAt, lateMs: d?.state === "Failed" && finalAt ? finalAt - d.returnAt : null };
});
const returned = rows.filter((r) => r.state === "Failed");
const summary = {
  sends: rows.length, delivered: rows.filter((r) => r.state === "Succeeded").length, returned: returned.length,
  lost: rows.filter((r) => r.state === "open").length,
  early: returned.filter((r) => (r.lateMs ?? 0) < -5000).length,
  late: returned.filter((r) => (r.lateMs ?? 0) > 60_000).length,
  matchesModel: rows.filter((r) => r.state === r.expect).length,
  maxReturnLagMs: Math.max(0, ...returned.map((r) => r.lateMs ?? 0)),
  hourMs: H, modelMinOverlapH: MIN_OVERLAP_H, schedule: "06-10 and 18-22, then a day with no supply, then 07-15, then 06-10",
};
console.log(summary);
console.log("run", writeRun("replay", { startedAt: new Date(t0).toISOString(), phoneNode: NODE, windows: WINDOWS, log, rows, summary }));
