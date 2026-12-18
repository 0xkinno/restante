// Write the live post-to-phone channel into infra/fnn/channels.json.  npx tsx scripts/record-channel.ts <phone>
import { readFileSync, writeFileSync } from "node:fs";
import { rpcFor, ROOT } from "../apps/post/src/nodes.ts";
const phone = process.argv[2];
const pk = (await rpcFor(phone).nodeInfo()).pubkey;
const c = (await rpcFor("post").listChannels(pk)).channels.find((x) => x.state.state_name === "ChannelReady")!;
const tx = String((c as any).channel_outpoint).slice(0, 66);
const f = `${ROOT}/infra/fnn/channels.json`; const list = JSON.parse(readFileSync(f, "utf8"));
const e = list.find((x: any) => x.from === "post" && x.to === phone);
Object.assign(e, { channel_id: c.channel_id, state: "ChannelReady", funding_tx: tx, link: `https://pudge.explorer.nervos.org/transaction/${tx}` });
writeFileSync(f, JSON.stringify(list, null, 2) + "\n"); console.log(phone, c.channel_id.slice(0, 12), tx.slice(0, 12));
