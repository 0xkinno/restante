// Fails if any name on the private list appears in committed files. The list lives in reference/names.txt
// (gitignored) or the RESTANTE_NAMES env var (a CI secret, comma separated). Skipped when neither exists.
import { readFileSync, existsSync } from "node:fs";
import { execSync } from "node:child_process";
const ROOT = new URL("..", import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1");
const src = process.env.RESTANTE_NAMES ?? (existsSync(ROOT + "reference/names.txt") ? readFileSync(ROOT + "reference/names.txt", "utf8") : "");
const names = src.split("\n").filter((l) => !l.trim().startsWith("#")).join(",").split(",").map((s) => s.trim()).filter((s) => s && !s.startsWith("#"));
if (!names.length) { console.log("check-names: no list present, skipped"); process.exit(0); }
const files = execSync("git ls-files", { cwd: ROOT, encoding: "utf8" }).split("\n").filter((f) => f && !/(^|\/)(pnpm-lock\.yaml|.*\.png|.*\.jpg|.*\.mp4|.*\.woff2?)$/.test(f));
const bad = [];
for (const f of files) {
  if (!existsSync(ROOT + f)) continue;
  const lines = readFileSync(ROOT + f, "utf8").split("\n");
  lines.forEach((l, i) => { for (const n of names) if (new RegExp(`\\b${n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "i").test(l)) bad.push(`${f}:${i + 1} "${n}"`); });
  for (const n of names) if (new RegExp(`\\b${n}\\b`, "i").test(f)) bad.push(`${f} path contains "${n}"`);
}
if (bad.length) { console.error(bad.join("\n")); console.error(`check-names: ${bad.length} hit(s)`); process.exit(1); }
console.log(`check-names: clean against ${names.length} names`);
