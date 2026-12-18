// Parses every mermaid block in README.md with the mermaid library, as GitHub does, so a diagram never ships broken.
import { chromium } from "playwright";
import { readFileSync } from "node:fs";
const blocks = [...readFileSync(new URL("../README.md", import.meta.url), "utf8").matchAll(/```mermaid\n([\s\S]*?)```/g)].map((m) => m[1]);
const b = await chromium.launch(); const p = await b.newPage();
await p.setContent('<script type="module">import m from "https://cdn.jsdelivr.net/npm/mermaid@11/dist/mermaid.esm.min.mjs"; window.mermaid = m; window.ready = true;</script>');
await p.waitForFunction(() => window.ready, null, { timeout: 30_000 });
let bad = 0;
for (const [i, src] of blocks.entries()) {
  const r = await p.evaluate(async (s) => { try { await window.mermaid.parse(s); return "ok"; } catch (e) { return String(e.message || e).slice(0, 300); } }, src);
  if (r !== "ok") bad++;
  console.log(`diagram ${i + 1}: ${r}`);
}
await b.close(); process.exit(bad ? 1 : 0);
