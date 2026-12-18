// Split a node's CKB into several cells so it can fund and accept several channels at once
// (one big cell first, then N equal cells; change comes last).
//   npx tsx scripts/split-cells.ts post 7 5000
import { ccc } from "@ckb-ccc/core";
import { readFileSync } from "node:fs";
const ROOT = new URL("..", import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1");
const [name = "post", countS = "7", eachS = "5000", bigS = "40000"] = process.argv.slice(2);
const keys = JSON.parse(readFileSync(ROOT + ".secrets/keys.json", "utf8"));
const client = new ccc.ClientPublicTestnet();
const signer = new ccc.SignerCkbPrivateKey(client, "0x" + keys[name]);
const { script } = await signer.getRecommendedAddressObj();
const outputs = [{ lock: script, capacity: ccc.fixedPointFrom(bigS) }];
for (let i = 0; i < Number(countS); i++) outputs.push({ lock: script, capacity: ccc.fixedPointFrom(eachS) });
const tx = ccc.Transaction.from({ outputs });
await tx.completeInputsByCapacity(signer);
await tx.completeFeeBy(signer, 1000);
const hash = await signer.sendTransaction(tx);
console.log(JSON.stringify({ node: name, tx: hash, link: `https://pudge.explorer.nervos.org/transaction/${hash}` }));
for (let i = 0; i < 60; i++) {
  const s = await client.getTransaction(hash);
  if (s?.status === "committed") { console.log("committed"); break; }
  await new Promise((r) => setTimeout(r, 5000));
}
