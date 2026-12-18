// npx tsx scripts/nodes.ts start|stop|status [name...]
import { topology, startNode, stopNode, rpcAlive, waitRpc, rpcFor } from "../apps/post/src/nodes.ts";
const [cmd = "status", ...names] = process.argv.slice(2);
const list = names.length ? names : topology.nodes.map((n) => n.name);
for (const name of list) {
  if (cmd === "start") { const r = await startNode(name); console.log(name, r.started ? `started pid ${r.pid}` : "already up"); }
  else if (cmd === "stop") console.log(name, (await stopNode(name)) ? "stopped" : "not running");
}
if (cmd === "start") for (const name of list) console.log(name, (await waitRpc(name, 90_000)) ? "rpc up" : "rpc NOT up");
for (const name of list) {
  if (!(await rpcAlive(name))) { console.log(`${name.padEnd(8)} down`); continue; }
  const i = await rpcFor(name).nodeInfo();
  console.log(`${name.padEnd(8)} up  ${i.pubkey}  channels=${Number(i.channel_count)} pending=${Number(i.pending_channel_count)} peers=${Number(i.peers_count)}`);
}
