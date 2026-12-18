// Create one secp256k1 key per node (idempotent), derive its testnet address, and write:
//   .secrets/keys.json            plain key backup (gitignored, never leaves this machine except to the HF state repo)
//   .secrets/password             FIBER_SECRET_KEY_PASSWORD (fnn encrypts each ckb/key with it on first start)
//   infra/fnn/nodes/<n>/ckb/key   64 hex chars, no 0x (fnn refuses 0x)
//   infra/fnn/nodes.json          PUBLIC: name, ports, address, lock args
import { ccc } from "@ckb-ccc/core";
import { randomBytes } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const ROOT = new URL("..", import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1");
const topo = JSON.parse(readFileSync(join(ROOT, "infra/fnn/topology.json"), "utf8"));
const SECRETS = join(ROOT, ".secrets");
mkdirSync(SECRETS, { recursive: true });
const keysFile = join(SECRETS, "keys.json");
const keys: Record<string, string> = existsSync(keysFile) ? JSON.parse(readFileSync(keysFile, "utf8")) : {};
const pwFile = join(SECRETS, "password");
if (!existsSync(pwFile)) writeFileSync(pwFile, randomBytes(16).toString("hex"));

const client = new ccc.ClientPublicTestnet();
const pub: unknown[] = [];
for (const n of topo.nodes) {
  if (!keys[n.name]) keys[n.name] = randomBytes(32).toString("hex");
  const signer = new ccc.SignerCkbPrivateKey(client, "0x" + keys[n.name]);
  const addr = await signer.getRecommendedAddressObj();
  const dir = join(ROOT, "infra/fnn/nodes", n.name, "ckb");
  mkdirSync(dir, { recursive: true });
  const keyPath = join(dir, "key");
  if (!existsSync(keyPath)) writeFileSync(keyPath, keys[n.name]);
  pub.push({ name: n.name, role: n.role, rpc: n.rpc, p2p: n.p2p, address: addr.toString(), lockArgs: addr.script.args });
}
writeFileSync(keysFile, JSON.stringify(keys, null, 2));
writeFileSync(join(ROOT, "infra/fnn/nodes.json"), JSON.stringify({ network: "testnet", nodes: pub }, null, 2) + "\n");
console.log(JSON.stringify(pub, null, 2));
