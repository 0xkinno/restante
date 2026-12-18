// Shared helpers for scripts that act as a phone and a sender against the post office API.
import { newSecret, paymentHash, type Hex } from "@restante/fiber";
import { writeFileSync, mkdirSync } from "node:fs";
export const API = process.env.API ?? "http://127.0.0.1:8790";
import { existsSync, readFileSync } from "node:fs";
export const ROOT0 = new URL("..", import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1");
export const ADMIN = process.env.RESTANTE_ADMIN_TOKEN ?? (existsSync(ROOT0 + ".secrets/admin") ? readFileSync(ROOT0 + ".secrets/admin", "utf8").trim() : "");
export const ROOT = new URL("..", import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1");
export const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export async function api<T = any>(path: string, body?: unknown): Promise<T> {
  const r = await fetch(API + path, {
    method: body === undefined ? "GET" : "POST",
    headers: { "content-type": "application/json", ...(ADMIN ? { "x-restante-admin": ADMIN } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const j = await r.json();
  if (!r.ok) throw new Error(`${path} ${r.status}: ${j.error ?? JSON.stringify(j)}`);
  return j as T;
}

/** A phone the script holds the secrets for (exactly what the browser does on /phone). */
export async function newPhone(prefer?: string, count = 20) {
  const secrets = Array.from({ length: count }, () => newSecret());
  const byHash = new Map<string, Hex>(secrets.map((s) => [paymentHash(s), s]));
  const all = [...byHash.keys()];
  const ph = await api<{ id: string; node: string }>("/phones", { hash_list: all.slice(0, 20), prefer, label: "script" });
  for (let i = 20; i < all.length; i += 20) await api(`/phones/${ph.id}/slots`, { hash_list: all.slice(i, i + 20) });
  return { ...ph, secretFor: (h: string) => byHash.get(h.toLowerCase())! };
}

export async function power(phoneId: string, on: boolean, timeoutMs = 120_000) {
  const t0 = Date.now();
  await api(`/phones/${phoneId}/power`, { on });
  for (;;) {
    const s = await api<{ on: boolean; online: boolean; powering: boolean }>(`/phones/${phoneId}`);
    if (!s.powering && (on ? s.online : !s.on)) return Date.now() - t0;
    if (Date.now() - t0 > timeoutMs) throw new Error(`power ${on} timed out`);
    await sleep(500);
  }
}

export async function waitState(id: string, states: string[], timeoutMs = 120_000) {
  const t0 = Date.now();
  for (;;) {
    const d = await api(`/deliveries/${id}`);
    if (states.includes(d.state)) return d;
    if (Date.now() - t0 > timeoutMs) throw new Error(`delivery ${id} stuck in ${d.state} (${d.lastError ?? ""})`);
    await sleep(400);
  }
}

/** Wait until leg 2 sits at the phone, then hand over the secret (what the phone page does). */
export async function openWhenArrived(id: string, secret: Hex, timeoutMs = 120_000) {
  const t0 = Date.now();
  for (;;) {
    const d = await api(`/deliveries/${id}`);
    if (d.state !== "InFlight") { if (Date.now() - t0 > timeoutMs) throw new Error(`never reached the phone (${d.state})`); await sleep(500); continue; }
    try { return await api(`/deliveries/${id}/release`, { preimage: secret }); }
    catch (e) {
      if (!/not reached the phone|nothing to open: delivery is (Deferred|Dispatching)/.test((e as Error).message)) throw e;
    }
    if (Date.now() - t0 > timeoutMs) throw new Error("leg 2 never reached the phone");
    await sleep(1000);
  }
}

export function writeRun(name: string, data: unknown) {
  mkdirSync(ROOT + "runs", { recursive: true });
  const f = `${ROOT}runs/${name}-${new Date().toISOString().replace(/[:.]/g, "-")}.json`;
  writeFileSync(f, JSON.stringify(data, null, 2) + "\n");
  return f;
}
