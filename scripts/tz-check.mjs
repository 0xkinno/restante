// Loads every main page with the browser in a different timezone from the server and reports hydration or console errors.
import { chromium } from "playwright";
const WEB = process.env.WEB ?? "http://localhost:3005";
const b = await chromium.launch(); let bad = 0;
for (const tz of ["America/New_York", "Asia/Tokyo"]) {
  const ctx = await b.newContext({ timezoneId: tz });
  for (const path of ["/", "/try", "/post-office", "/proof", "/verify", "/business", "/send", "/track/d_ecb04ac32b01"]) {
    const p = await ctx.newPage(); const errs = [];
    p.on("pageerror", (e) => errs.push(String(e).slice(0, 120))); p.on("console", (m) => m.type() === "error" && errs.push(m.text().slice(0, 120)));
    await p.goto(WEB + path, { waitUntil: "networkidle" }); await p.waitForTimeout(1500);
    if (errs.length) bad++; console.log(tz, path, errs.length ? errs.join(" | ") : "ok"); await p.close();
  }
}
await b.close(); process.exit(bad ? 1 : 0);
