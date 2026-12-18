// Amounts are integers in shannons (1 CKB = 100,000,000). Never floats on the money path.
export type Hex = `0x${string}`;
export const SHANNONS_PER_CKB = 100_000_000n;
export const hex = (n: bigint | number): Hex => `0x${BigInt(n).toString(16)}`;
export const fromHex = (h: string | null | undefined): bigint => (h ? BigInt(h) : 0n);
export const ckbToShannons = (ckb: number | string): bigint => {
  const [w, f = ""] = String(ckb).split(".");
  if (!/^\d+$/.test(w) || !/^\d*$/.test(f) || f.length > 8) throw new Error(`bad CKB amount: ${ckb}`);
  return BigInt(w) * SHANNONS_PER_CKB + BigInt((f + "00000000").slice(0, 8));
};
export const shannonsToCkb = (s: bigint): string => {
  const neg = s < 0n; const a = neg ? -s : s;
  const w = a / SHANNONS_PER_CKB; const f = (a % SHANNONS_PER_CKB).toString().padStart(8, "0").replace(/0+$/, "");
  return `${neg ? "-" : ""}${w}${f ? "." + f : ""}`;
};
/** Fee in basis points, rounded UP for the sender (never down for the recipient). */
export const feeFor = (amount: bigint, bps: number): bigint => (amount * BigInt(bps) + 9_999n) / 10_000n;
