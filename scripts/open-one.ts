// Open one post-funded channel with timeouts on every call; prints each step.
//   npx tsx scripts/open-one.ts <from> <to> <ckb>
import { spec, rpcFor, sleep } from "../apps/post/src/nodes.ts";
import { multiaddr, ckbToShannons } from "@restante/fiber";
const [from, to, ckb] = process.argv.slice(2);
const t = <T>(p: Promise<T>, ms = 20_000) => Promise.race([p, new Promise<T>((_, r) => setTimeout(() => r(new Error("timeout")), ms))]);
const A = rpcFor(from), B = rpcFor(to);
const pk = (await t(B.nodeInfo())).pubkey; console.log("peer", to, pk.slice(0, 12));
await t(A.connectPeer(multiaddr("127.0.0.1", spec(to).p2p, pk))).catch((e) => console.log("connect:", e.message));
await sleep(2000);
const live = (await t(A.listChannels(pk))).channels.filter((c) => !/Closed|ShuttingDown/i.test(c.state.state_name));
if (live.length) { console.log("exists", live[0].channel_id, live[0].state.state_name); process.exit(0); }
const r = await t(A.openChannel(pk, ckbToShannons(Number(ckb))), 60_000); console.log("opening", r.temporary_channel_id);
for (let i = 0; i < 120; i++) {
  await sleep(10_000);
  const c = (await t(A.listChannels(pk)).catch(() => ({ channels: [] as any[] }))).channels.filter((c: any) => !/Closed/i.test(c.state.state_name));
  if (c[0]) console.log(`${i * 10}s`, c[0].state.state_name);
  if (c[0]?.state.state_name === "ChannelReady") { console.log("READY", c[0].channel_id, c[0].channel_outpoint ?? ""); process.exit(0); }
}
process.exit(1);
