// The phone's keys. Secrets are made in this browser with crypto.getRandomValues, kept in IndexedDB, and
// never sent anywhere until this phone opens an envelope. Only their hashes go to the post office.
"use client";
import { newSecret, paymentHash } from "@restante/fiber/hash";
import { api } from "./api";

const DB = "restante-phone", STORE = "secrets";

function open(): Promise<IDBDatabase> {
  return new Promise((res, rej) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(STORE);
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
}
async function tx<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open();
  return new Promise((res, rej) => {
    const t = db.transaction(STORE, mode);
    const req = fn(t.objectStore(STORE));
    req.onsuccess = () => res(req.result);
    req.onerror = () => rej(req.error);
  });
}
export const putSecret = (hash: string, secret: string) => tx("readwrite", (s) => s.put(secret, hash.toLowerCase()));
export const getSecret = (hash: string) => tx<string | undefined>("readonly", (s) => s.get(hash.toLowerCase()) as IDBRequest<string | undefined>);
export const countSecrets = () => tx<number>("readonly", (s) => s.count());

/** Make n receive slots: secrets stay here, hashes go to the post office. */
export async function makeSlots(n: number): Promise<string[]> {
  const hashes: string[] = [];
  for (let i = 0; i < n; i++) {
    const s = newSecret();
    const h = paymentHash(s);
    await putSecret(h, s);
    hashes.push(h);
  }
  return hashes;
}

const PHONE_KEY = "restante-phone-id";
export function savedPhoneId(scope = "default"): string | null {
  try { return localStorage.getItem(`${PHONE_KEY}:${scope}`); } catch { return null; }
}

/** This browser's phone: reuse it if the post office still knows it, otherwise register a new one. */
export async function ensurePhone(scope = "default", prefer?: string): Promise<{ id: string; node: string; label: string }> {
  const existing = savedPhoneId(scope);
  if (existing) {
    try {
      const p = await api<{ id: string; node: string; label: string; slotsLeft: number }>(`/phones/${existing}`);
      if (p.slotsLeft < 3) await api(`/phones/${existing}/slots`, { hash_list: await makeSlots(10) });
      return p;
    } catch { /* unknown to this post office: register again */ }
  }
  const hashes = await makeSlots(10);
  const p = await api<{ id: string; node: string; label: string }>("/phones", { hash_list: hashes, prefer, label: scope === "try" ? "Mama" : "My phone" });
  try { localStorage.setItem(`${PHONE_KEY}:${scope}`, p.id); } catch { /* private mode */ }
  return p;
}
