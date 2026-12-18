// Every number in README marked <!--fact:key-->value<!--/fact--> must equal docs/FACTS.json at that key path.
import { readFileSync, existsSync } from "node:fs";
const ROOT = new URL("..", import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1");
const facts = JSON.parse(readFileSync(ROOT + "docs/FACTS.json", "utf8"));
const get = (k) => k.split(".").reduce((o, p) => (o == null ? undefined : o[p]), facts);
const fmt = (v) => (typeof v === "number" ? (Number.isInteger(v) ? v.toLocaleString("en-US") : String(+v.toFixed(1))) : String(v));
const bad = []; let n = 0;
for (const f of ["README.md", "PROOF.md", "JUDGE.md"]) {
  if (!existsSync(ROOT + f)) continue;
  for (const m of readFileSync(ROOT + f, "utf8").matchAll(/<!--fact:([\w.-]+)-->(.*?)<!--\/fact-->/g)) {
    n++;
    const want = get(m[1]);
    if (want === undefined) bad.push(`${f}: fact ${m[1]} missing from FACTS.json`);
    else if (fmt(want) !== m[2].trim() && String(want) !== m[2].trim()) bad.push(`${f}: ${m[1]} says "${m[2]}", FACTS has "${fmt(want)}"`);
  }
}
if (bad.length) { console.error(bad.join("\n")); process.exit(1); }
console.log(`check-facts: ${n} marked numbers match docs/FACTS.json`);
