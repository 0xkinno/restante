// The node supervisor. Renders each node's fnn config, starts and stops fnn processes, and reports which
// are up. Switching a phone "off" stops its fnn process for real: the post office loses the peer, and any
// payment sent straight to it fails. Works the same on Windows (fnn.exe) and Linux (the hosted container).
import { spawn, execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync, openSync, rmSync } from "node:fs";
import { join, resolve } from "node:path";
import { FiberRpc, type CallLog } from "@restante/fiber";

export interface NodeSpec { name: string; role: "post-office" | "sender" | "phone"; rpc: number; p2p: number }

const IS_WIN = process.platform === "win32";
export const ROOT = resolve(new URL("../../..", import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1"));
export const NODES_DIR = process.env.NODES_DIR ?? join(ROOT, "infra/fnn/nodes");
const FNN = process.env.FNN_BIN ?? (IS_WIN ? join(ROOT, "infra/fnn/bin/fnn.exe") : existsSync(join(ROOT, "infra/fnn/bin/fnn")) ? join(ROOT, "infra/fnn/bin/fnn") : "fnn");
const BASE_CONFIG = process.env.FNN_BASE_CONFIG ?? join(ROOT, "infra/fnn/testnet.base.yml");

export const topology = JSON.parse(readFileSync(join(ROOT, "infra/fnn/topology.json"), "utf8")) as {
  network: string; currency: "Fibt"; nodes: NodeSpec[]; channels: { from: string; to: string; ckb: number }[];
};
export const spec = (name: string) => {
  const s = topology.nodes.find((n) => n.name === name);
  if (!s) throw new Error(`unknown node ${name}`);
  return s;
};

function password(): string {
  if (process.env.FIBER_SECRET_KEY_PASSWORD) return process.env.FIBER_SECRET_KEY_PASSWORD;
  const f = join(ROOT, ".secrets/password");
  if (existsSync(f)) return readFileSync(f, "utf8").trim();
  throw new Error("FIBER_SECRET_KEY_PASSWORD missing (run scripts/keys.ts)");
}

/** Render config.yml for a node from the bundled testnet config, changing only what we must. */
export function renderConfig(n: NodeSpec): string {
  let y = readFileSync(BASE_CONFIG, "utf8");
  const ckbRpc = process.env.CKB_RPC_URL ?? "https://testnet.ckbapp.dev/";
  y = y.replace(/listening_addr: "\/ip4\/0\.0\.0\.0\/tcp\/8228"/, `listening_addr: "/ip4/127.0.0.1/tcp/${n.p2p}"`);
  y = y.replace(/  # announced_node_name: .*/, `  announced_node_name: "restante-${n.name}"`);
  y = y.replace(/  announce_listening_addr: true/, "  announce_listening_addr: false");
  // The post office holds other people's locked money: every store write waits for the disk.
  if (n.role === "post-office") y = y.replace(/  # store_sync_writes: false/, "  store_sync_writes: true");
  y = y.replace(/listening_addr: "127\.0\.0\.1:8227"/, `listening_addr: "127.0.0.1:${n.rpc}"\n  enabled_modules: [channel, graph, payment, info, invoice, peer, pubsub]`);
  y = y.replace(/rpc_url: "https:\/\/testnet\.ckbapp\.dev\/"/, `rpc_url: "${ckbRpc}"`);
  return y;
}

export const rpcUrl = (n: NodeSpec) => `http://127.0.0.1:${n.rpc}`;
export const rpcFor = (name: string, log?: CallLog) => new FiberRpc(name, rpcUrl(spec(name)), log);

const pidFile = (name: string) => join(NODES_DIR, name, "fnn.pid");

export async function rpcAlive(name: string, timeoutMs = 2000): Promise<boolean> {
  try {
    const r = await fetch(rpcUrl(spec(name)), {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "node_info", params: [] }),
      signal: AbortSignal.timeout(timeoutMs),
    });
    return r.ok;
  } catch { return false; }
}

function pidAlive(pid: number): boolean {
  try { process.kill(pid, 0); return true; } catch { return false; }
}

export async function startNode(name: string): Promise<{ started: boolean; pid?: number }> {
  const n = spec(name);
  if (await rpcAlive(name)) return { started: false };
  const dir = join(NODES_DIR, name);
  mkdirSync(dir, { recursive: true });
  if (!existsSync(join(dir, "ckb/key"))) throw new Error(`node ${name} has no ckb/key`);
  writeFileSync(join(dir, "config.yml"), renderConfig(n));
  const out = openSync(join(dir, "node.log"), "a");
  const child = spawn(FNN, ["-c", join(dir, "config.yml"), "-d", dir], {
    cwd: dir,
    env: { ...process.env, FIBER_SECRET_KEY_PASSWORD: password(), RUST_LOG: process.env.RUST_LOG ?? "info" },
    stdio: ["ignore", out, out],
    detached: true,
    windowsHide: true,
  });
  child.unref();
  writeFileSync(pidFile(name), String(child.pid));
  return { started: true, pid: child.pid };
}

export async function stopNode(name: string): Promise<boolean> {
  const f = pidFile(name);
  let pid = existsSync(f) ? Number(readFileSync(f, "utf8")) : NaN;
  if (!pid || !pidAlive(pid)) pid = findPidByPort(spec(name).rpc) ?? NaN;
  if (!pid) return false;
  try {
    if (IS_WIN) execFileSync("taskkill", ["/PID", String(pid), "/T", "/F"], { stdio: "ignore" });
    else { try { process.kill(-pid, "SIGTERM"); } catch { process.kill(pid, "SIGTERM"); } }
  } catch { /* already gone */ }
  for (let i = 0; i < 40 && (await rpcAlive(name, 500)); i++) await sleep(250);
  rmSync(f, { force: true });
  return true;
}

function findPidByPort(port: number): number | null {
  try {
    if (IS_WIN) {
      const out = execFileSync("netstat", ["-ano", "-p", "tcp"], { encoding: "utf8" });
      const line = out.split(/\r?\n/).find((l) => l.includes(`127.0.0.1:${port} `) && /LISTENING/.test(l));
      return line ? Number(line.trim().split(/\s+/).pop()) : null;
    }
    const out = execFileSync("sh", ["-c", `ss -ltnp 'sport = :${port}' | grep -oE 'pid=[0-9]+' | head -1 | cut -d= -f2`], { encoding: "utf8" });
    return out.trim() ? Number(out.trim()) : null;
  } catch { return null; }
}

export async function waitRpc(name: string, ms = 60_000): Promise<boolean> {
  const t = Date.now();
  while (Date.now() - t < ms) { if (await rpcAlive(name)) return true; await sleep(500); }
  return false;
}

export const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
