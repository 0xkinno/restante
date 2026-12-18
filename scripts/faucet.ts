// Claim testnet CKB from the Nervos faucet API for each node (no captcha), then poll balances.
//   npx tsx scripts/faucet.ts            claim per topology.json, then wait for balances
//   npx tsx scripts/faucet.ts --check    only print balances
import { ccc } from "@ckb-ccc/core";
import { readFileSync } from "node:fs";
const ROOT = new URL("..", import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1");
const topo = JSON.parse(readFileSync(ROOT + "infra/fnn/topology.json", "utf8"));
const pub = JSON.parse(readFileSync(ROOT + "infra/fnn/nodes.json", "utf8")).nodes as { name: string; address: string }[];
const client = new ccc.ClientPublicTestnet();
const only = process.argv.slice(2).filter((a) => !a.startsWith("--"));

async function balance(address: string) {
  const a = await ccc.Address.fromString(address, client);
  return Number((await client.getBalance([a.script])) / 100_000_000n);
}

if (!process.argv.includes("--check")) {
  for (const n of topo.nodes) {
    if (only.length && !only.includes(n.name)) continue;
    const address = pub.find((p) => p.name === n.name)!.address;
    for (const amount of n.faucet) {
      const r = await fetch("https://faucet-api.nervos.org/claim_events", {
        method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ claim_event: { address_hash: address, amount } }),
      });
      console.log(n.name, amount, r.status, (await r.text()).slice(0, 160));
    }
  }
}
for (let i = 0; i < 30; i++) {
  const rows = await Promise.all(pub.map(async (p) => [p.name, await balance(p.address)] as const));
  console.log(new Date().toISOString(), rows.map(([n, b]) => `${n}=${b}`).join(" "));
  if (process.argv.includes("--check") || rows.every(([, b]) => b > 0)) break;
  await new Promise((r) => setTimeout(r, 20_000));
}
