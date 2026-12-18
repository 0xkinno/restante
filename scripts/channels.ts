// Connect peers by explicit multiaddr and open the channels in topology.json (idempotent).
// Sender channels first, then post-funded channels to each phone. Waits for ChannelReady and writes
// infra/fnn/channels.json with explorer links.
//   npx tsx scripts/channels.ts [--only from:to]
import { readFileSync, writeFileSync } from "node:fs";
import { topology, spec, rpcFor, sleep, ROOT } from "../apps/post/src/nodes.ts";
import { multiaddr, ckbToShannons, type Channel } from "@restante/fiber";

const pubkeys: Record<string, string> = {};
// a phone that is switched off has no RPC; its pubkey is only needed if one of its channels is being opened
for (const n of topology.nodes) pubkeys[n.name] = await rpcFor(n.name).nodeInfo().then((i) => i.pubkey).catch(() => "");
const only = process.argv.includes("--only") ? process.argv[process.argv.indexOf("--only") + 1] : null;

const live = (c: Channel) => !/Closed|ShuttingDown/i.test(c.state.state_name);
const before: { from: string; to: string }[] = JSON.parse(readFileSync(`${ROOT}/infra/fnn/channels.json`, "utf8"));
const known = (a: string, b: string) => !!pubkeys[a] && !!pubkeys[b];
async function channelsBetween(a: string, b: string) {
  return (await rpcFor(a).listChannels(pubkeys[b])).channels.filter(live);
}

for (const ch of topology.channels) {
  if (only && only !== `${ch.from}:${ch.to}`) continue;
  const from = rpcFor(ch.from);
  await from.connectPeer(multiaddr("127.0.0.1", spec(ch.to).p2p, pubkeys[ch.to])).catch((e) => console.log("connect", ch.from, ch.to, e.message));
  await sleep(1500);
  const existing = await channelsBetween(ch.from, ch.to);
  if (existing.length) { console.log(`${ch.from} -> ${ch.to}: exists (${existing[0].state.state_name})`); continue; }
  for (let attempt = 1; attempt <= 6; attempt++) {
    try {
      const r = await from.openChannel(pubkeys[ch.to], ckbToShannons(ch.ckb));
      console.log(`${ch.from} -> ${ch.to}: opening ${ch.ckb} CKB, temp ${r.temporary_channel_id}`);
      break;
    } catch (e) {
      console.log(`${ch.from} -> ${ch.to}: open failed (${(e as Error).message}), retry ${attempt}`);
      await sleep(10_000);
    }
  }
  await sleep(3000);
}

// Wait for every channel to be ready.
const t0 = Date.now();
for (;;) {
  const rows: string[] = [];
  let allReady = true;
  for (const ch of topology.channels) {
    if (!known(ch.from, ch.to)) { rows.push(`${ch.from}->${ch.to}:off`); continue; }
    const cs = await channelsBetween(ch.from, ch.to);
    const s = cs[0]?.state.state_name ?? "missing";
    if (s !== "ChannelReady") allReady = false;
    rows.push(`${ch.from}->${ch.to}:${s}`);
  }
  console.log(Math.round((Date.now() - t0) / 1000) + "s", rows.join(" "));
  if (allReady || Date.now() - t0 > 15 * 60_000) break;
  await sleep(10_000);
}

const out = [];
for (const ch of topology.channels) {
  if (!known(ch.from, ch.to)) { const old = before.find((b) => b.from === ch.from && b.to === ch.to); if (old) out.push(old); continue; }
  const c = (await channelsBetween(ch.from, ch.to))[0];
  if (!c) continue;
  const tx = c.channel_outpoint ? c.channel_outpoint.slice(0, 66) : null;
  out.push({ from: ch.from, to: ch.to, ckb: ch.ckb, channel_id: c.channel_id, state: c.state.state_name,
    funding_tx: tx, link: tx ? `https://pudge.explorer.nervos.org/transaction/${tx}` : null });
}
writeFileSync(`${ROOT}/infra/fnn/channels.json`, JSON.stringify(out, null, 2) + "\n");
console.log(JSON.stringify(out, null, 2));
