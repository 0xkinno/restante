// A tentacle PeerId is base58(0x12 0x20 || sha256(33-byte compressed pubkey)).
// Our nodes do not announce addresses, so peers are dialled by an explicit multiaddr.
import { createHash } from "node:crypto";

const B58 = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";

export function peerId(pubkey: string): string {
  const key = Buffer.from(pubkey.replace(/^0x/, ""), "hex");
  if (key.length !== 33) throw new Error("pubkey must be 33 bytes");
  const bytes = Buffer.concat([Buffer.from([0x12, 0x20]), createHash("sha256").update(key).digest()]);
  let n = BigInt("0x" + bytes.toString("hex"));
  let out = "";
  while (n > 0n) { out = B58[Number(n % 58n)] + out; n /= 58n; }
  for (const b of bytes) { if (b === 0) out = "1" + out; else break; }
  return out;
}

export const multiaddr = (host: string, p2pPort: number, pubkey: string) =>
  `/ip4/${host}/tcp/${p2pPort}/p2p/${peerId(pubkey)}`;
