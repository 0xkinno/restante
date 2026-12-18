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
const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2, reducedMotion: "reduce" });
for (const [name, path] of shots) {
  const p = await ctx.newPage();
  await p.goto(WEB + path, { waitUntil: "networkidle" });
  await p.waitForTimeout(1500);
  if (name === "banner") {
    // hold the hero loop on the moment Mama's phone has woken and the postmark has landed
    await p.evaluate(() => { const s = document.getElementById("hero-svg"); s.pauseAnimations(); s.setCurrentTime(8.2); });
    await p.waitForTimeout(400);
  }
  if (await p.evaluate(() => window.scrollY) !== 0) throw new Error(`${name}: page is not at the top`);
  await p.screenshot({ path: `docs/media/${name}.png` });
  console.log(name, path);
  await p.close();
}
await b.close();
