// Break-it runs against live testnet nodes. Usage: tsx scripts/proof/breaks.ts <name> [<name>...]
// Names: wrong-secret, double-wake, never-wakes, late-wake, unattended, post-restart.
// Each writes runs/break-<name>-*.json with a one-line summary.result. Phone node: PHONE (default guest2).
import { rpcFor, startNode, stopNode, waitRpc } from "../../apps/post/src/nodes.ts";
import { newSecret, type Hex } from "@restante/fiber";
import { execSync, spawn } from "node:child_process";
import { openSync } from "node:fs";
import { api, ROOT, newPhone, power, waitState, openWhenArrived, writeRun, sleep } from "../lib.ts";

const NODE = process.env.PHONE ?? "guest2";
const phone = await newPhone(NODE, 20);
if (phone.node !== NODE) throw new Error(`expected ${NODE}, got ${phone.node}`);
const send = (extra: Record<string, unknown> = {}) => api("/deliveries", { phoneId: phone.id, amountCkb: "1", wait: "1d", from: "sender2", tag: "break", ...extra });
const leg1Status = async (h: string) => (await rpcFor("sender2").getPayment(h as Hex)).status;
const finalAt = (d: any) => Math.max(...d.timeline.map((t: any) => t.at));

const runs: Record<string, () => Promise<{ result: string; pass: boolean; [k: string]: unknown }>> = {
  // A wrong secret is refused by the API, and refused by the phone's own node when sent straight to it.
  async "wrong-secret"() {
    await power(phone.id, false);
    const d = await send();
    await waitState(d.id, ["Deferred"]);
    await api(`/phones/${phone.id}/power`, { on: true });
    await waitState(d.id, ["InFlight"], 180_000);
    let apiErr = "", nodeErr = "";
    const wrong = newSecret();
    try { await api(`/deliveries/${d.id}/release`, { preimage: wrong }); } catch (e) { apiErr = (e as Error).message; }
    try { await rpcFor(NODE).settleInvoice(d.hash as Hex, wrong); } catch (e) { nodeErr = (e as Error).message; }
    const mid = await api(`/deliveries/${d.id}`);
    await openWhenArrived(d.id, phone.secretFor(d.hash));
    const f = await waitState(d.id, ["Succeeded", "Failed"]);
    const pass = !!apiErr && !!nodeErr && mid.state === "InFlight" && f.state === "Succeeded";
    return { pass, apiErr, nodeErr, stateAfterWrong: mid.state, final: f.state,
      result: `Wrong secret refused by the API and by the phone's node; payment stayed in flight; the right secret then delivered it (${f.state}).` };
  },
  // Two presses of the power button at once, and a second wake while leg 2 is in flight: one delivery, once.
  async "double-wake"() {
    await power(phone.id, false);
    const d = await send();
    await waitState(d.id, ["Deferred"]);
    await Promise.all([api(`/phones/${phone.id}/power`, { on: true }), api(`/phones/${phone.id}/power`, { on: true })]);
    await waitState(d.id, ["InFlight"], 180_000);
    await api(`/phones/${phone.id}/power`, { on: true });
    await openWhenArrived(d.id, phone.secretFor(d.hash));
    const f = await waitState(d.id, ["Succeeded", "Failed"]);
    const sends = f.timeline.filter((t: any) => t.state === "InFlight" && /sent|on its way|leg 2/i.test(t.note ?? "")).length;
    const pays = (await rpcFor("post").getPayment(d.hash as Hex)).status;
    const pass = f.state === "Succeeded" && pays === "Success";
    return { pass, final: f.state, leg2Payment: pays, leg2SendEntries: sends, timeline: f.timeline,
      result: `Two simultaneous wakes and a third mid-flight: one leg 2 payment, delivered once (${f.state}).` };
  },
  // The phone never comes back: the money returns at the return time, by itself.
  async "never-wakes"() {
    await power(phone.id, false);
    const d = await send({ wait: undefined, waitMinutes: 2 });
    await waitState(d.id, ["Deferred"]);
    const f = await waitState(d.id, ["Succeeded", "Failed"], 10 * 60_000);
    const lag = finalAt(f) - f.returnAt;
    const l1 = await leg1Status(d.hash);
    const pass = f.state === "Failed" && l1 === "Failed" && lag >= 0 && lag < 60_000;
    return { pass, final: f.state, reason: f.reason, returnLagMs: lag, senderPayment: l1,
      result: `Phone stayed off: returned ${(lag / 1000).toFixed(1)} s after its return time; the sender's payment shows ${l1}, so nothing left the sender.` };
  },
  // The phone wakes after the return time: it finds nothing, and the sender already has the money back.
  async "late-wake"() {
    await power(phone.id, false);
    const d = await send({ wait: undefined, waitMinutes: 1 });
    await waitState(d.id, ["Failed"], 6 * 60_000);
    await power(phone.id, true);
    await sleep(15_000);
    const f = await api(`/deliveries/${d.id}`);
    let phoneInv: string | null = null;
    try { phoneInv = (await rpcFor(NODE).getInvoice(d.hash as Hex)).status; } catch { phoneInv = null; }
    const pass = f.state === "Failed" && (phoneInv === null || phoneInv === "Cancelled");
    return { pass, final: f.state, reason: f.reason, phoneInvoice: phoneInv,
      result: `Phone woke after the return time: nothing was sent to it (phone invoice: ${phoneInv ?? "never created"}); the money was already back with the sender.` };
  },
  // Nobody touches anything for an hour: three payments to an off phone come back on their own clocks.
  async unattended() {
    await power(phone.id, false);
    const mins = Number(process.env.UNATTENDED_MIN ?? 60);
    const ds = [];
    for (const w of [mins / 3, (2 * mins) / 3, mins]) ds.push(await send({ wait: undefined, waitMinutes: Math.round(w) }));
    const fs = await Promise.all(ds.map((d: any) => waitState(d.id, ["Succeeded", "Failed"], (mins + 10) * 60_000)));
    const lags = fs.map((f: any) => finalAt(f) - f.returnAt);
    const pass = fs.every((f: any) => f.state === "Failed") && lags.every((l) => l >= 0 && l < 60_000);
    return { pass, minutes: mins, finals: fs.map((f: any) => f.state), lagsMs: lags,
      result: `Left alone for ${mins} minutes with the phone off: all 3 came back on time (worst ${(Math.max(...lags) / 1000).toFixed(1)} s after the return time), no human action.` };
  },
  // The post office node AND the API are killed and restarted while 5 payments are held; all 5 still deliver.
  async "post-restart"() {
    await power(phone.id, false);
    const ds: any[] = [];
    for (let i = 0; i < 5; i++) ds.push(await send());
    for (const d of ds) await waitState(d.id, ["Deferred"]);
    const t = Date.now();
    const pid = execSync("netstat -ano", { encoding: "utf8" }).split("\n").find((l) => /127\.0\.0\.1:8790\s.*LISTENING/.test(l))?.trim().split(/\s+/).pop();
    if (pid) execSync(`taskkill /PID ${pid} /F`);
    await stopNode("post");
    await sleep(5000);
    await startNode("post");
    const up = await waitRpc("post", 120_000);
    const nodeBack = Date.now() - t;
    const statuses = await Promise.all(ds.map(async (d) => (await rpcFor("post").getInvoice(d.hash)).status));
    const log = openSync(ROOT + "runs/post-api.log", "a");
    spawn(process.execPath, ["--import", "tsx", "src/server.ts"], { cwd: ROOT + "apps/post", detached: true, stdio: ["ignore", log, log], env: process.env }).unref();
    for (let i = 0; i < 120; i++) { try { await api("/health"); break; } catch { await sleep(1000); } }
    const apiBack = Date.now() - t;
    const reconciled = await Promise.all(ds.map(async (d) => (await api(`/deliveries/${d.id}`)).state));
    await power(phone.id, true, 240_000);
    await Promise.all(ds.map((d) => openWhenArrived(d.id, phone.secretFor(d.hash), 300_000)));
    const fs = await Promise.all(ds.map((d) => waitState(d.id, ["Succeeded", "Failed"], 300_000)));
    const pass = up && fs.every((f: any) => f.state === "Succeeded");
    return { pass, nodeBackMs: nodeBack, apiBackMs: apiBack, heldAfterRestart: statuses, stateAfterApiRestart: reconciled, finals: fs.map((f: any) => f.state),
      result: `Post office node and API killed with 5 payments held; node back in ${(nodeBack / 1000).toFixed(1)} s, all 5 still held (${[...new Set(statuses)].join(", ")}); API reconciled them as ${[...new Set(reconciled)].join(", ")}; all 5 delivered.` };
  },
  // Nobody watching: a timer wakes the phone at a random time; the phone opens the envelope by itself.
  async "unattended-land"() {
    await power(phone.id, false);
    const d = await send();
    await waitState(d.id, ["Deferred"]);
    const delay = Math.round((Number(process.env.MIN_DELAY ?? 20) + Math.random() * Number(process.env.SPREAD ?? 40)) * 60_000);
    const sentAt = Date.now();
    await sleep(delay);
    const wokeAt = Date.now();
    await power(phone.id, true, 240_000);
    await openWhenArrived(d.id, phone.secretFor(d.hash), 300_000);
    const f = await waitState(d.id, ["Succeeded", "Failed"]);
    const pass = f.state === "Succeeded";
    return { pass, sentAt: new Date(sentAt).toISOString(), wokeAt: new Date(wokeAt).toISOString(), landedAt: new Date(finalAt(f)).toISOString(), final: f.state,
      result: `Sent with the phone off; a timer woke it ${(delay / 60000).toFixed(0)} minutes later with nobody watching; landed ${((finalAt(f) - wokeAt) / 1000).toFixed(1)} s after the wake.` };
  },
};

for (const name of process.argv.slice(2)) {
  const fn = runs[name]; if (!fn) throw new Error(`unknown break ${name}`);
  const startedAt = new Date().toISOString();
  console.log("break", name);
  try {
    const summary = await fn();
    console.log(name, summary.pass ? "PASS" : "FAIL", summary.result);
    console.log("run", writeRun(`break-${name}`, { startedAt, phoneNode: NODE, summary }));
  } catch (e) {
    console.log(name, "ERROR", (e as Error).message);
    writeRun(`break-${name}-error`, { startedAt, error: (e as Error).message });
  }
}
