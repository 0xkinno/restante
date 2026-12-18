// README images: one landscape banner and four product shots, all the same 1440x900 viewport at 2x, so they
// line up as an even 2x2 grid. Run against a production build: WEB=http://localhost:3005 node scripts/readme-shots.mjs
import { chromium } from "playwright";
import { readFileSync } from "node:fs";
const WEB = process.env.WEB ?? "http://localhost:3005";
const facts = JSON.parse(readFileSync(new URL("../docs/FACTS.json", import.meta.url), "utf8"));
const delivered = facts.recent.find((r) => r.state === "Succeeded")?.id ?? facts.lastDelivery.id;
const shots = [
  ["banner", "/", 0], ["try", "/try", 0], ["track", `/track/${delivered}`, 0], ["post-office", "/post-office", 0], ["proof", "/proof", 0],
];
const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2, reducedMotion: "no-preference" });
for (const [name, path] of shots) {
  const p = await ctx.newPage();
  await p.goto(WEB + path, { waitUntil: "networkidle" });
  // let reveals run, then come back to the top
  for (let i = 0; i < 6; i++) { await p.mouse.wheel(0, 500); await p.waitForTimeout(120); }
  await p.evaluate(() => window.scrollTo(0, 0)); await p.waitForTimeout(name === "banner" ? 6200 : 1500);
  await p.screenshot({ path: `docs/media/${name}.png` });
  console.log(name, path);
  await p.close();
}
await b.close();
