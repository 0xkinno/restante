// UI checks with Playwright Chromium: every route at every viewport, both themes.
// Full-page capture, console errors, horizontal scroll, overlaps among h1 / primary buttons / nav / hero SVG,
// tap targets under 44 px, axe-core serious or critical violations. Writes docs/captures/ and docs/ui-report.json.
// Usage: WEB=http://localhost:3005 node scripts/ui-check.mjs [route-filter]
import { chromium } from "playwright";
import AxeBuilder from "@axe-core/playwright";
import { mkdirSync, writeFileSync } from "node:fs";
const ROOT = new URL("..", import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1");
const WEB = process.env.WEB ?? "http://localhost:3005";
const API = process.env.API ?? "http://127.0.0.1:8790";
const VIEWPORTS = (process.env.VIEWPORTS ?? "390x844,412x915,768x1024,1024x1366,1280x800,1440x900,1920x1080").split(",");
const THEMES = (process.env.THEMES ?? "light,dark").split(",");
const last = (await (await fetch(`${API}/deliveries?limit=30`)).json()).find((d) => d.state === "Succeeded");
const ROUTES = [["landing", "/"], ["try", "/try"], ["send", "/send"], ["phone", `/phone/${last.phoneId}`], ["track", `/track/${last.id}`],
  ["post-office", "/post-office"], ["verify", `/verify?id=${last.id}`], ["proof", "/proof"], ["business", "/business"]]
  .filter(([n]) => !process.argv[2] || n === process.argv[2]);
const report = [];
const browser = await chromium.launch();
for (const vp of VIEWPORTS) {
  const [width, height] = vp.split("x").map(Number);
  for (const theme of THEMES) {
    const ctx = await browser.newContext({ viewport: { width, height }, colorScheme: theme, reducedMotion: "reduce", deviceScaleFactor: 1 });
    await ctx.addInitScript((t) => { try { localStorage.setItem("restante-theme", t); } catch {} }, theme);
    for (const [name, path] of ROUTES) {
      const page = await ctx.newPage();
      const errors = [];
      page.on("console", (m) => { if (m.type() === "error") errors.push(m.text().slice(0, 200)); });
      page.on("pageerror", (e) => errors.push(String(e).slice(0, 200)));
      await page.goto(WEB + path, { waitUntil: "networkidle", timeout: 60_000 }).catch((e) => errors.push("goto " + e.message));
      await page.waitForTimeout(800);
      // scroll through so in-view reveals run, as they do for a reader
      await page.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight; y += innerHeight / 2) { scrollTo(0, y); await new Promise((r) => setTimeout(r, 120)); } scrollTo(0, 0); });
      await page.waitForTimeout(700);
      const m = await page.evaluate(() => {
        const box = (el) => { const r = el.getBoundingClientRect(); return { x: r.x, y: r.y + scrollY, w: r.width, h: r.height }; };
        const vis = (el) => { const s = getComputedStyle(el); const r = el.getBoundingClientRect(); return s.display !== "none" && s.visibility !== "hidden" && r.width > 0 && r.height > 0; };
        const items = [];
        const h1 = document.querySelector("h1"); if (h1 && vis(h1)) items.push(["h1", box(h1)]);
        document.querySelectorAll(".btn-primary").forEach((b, i) => vis(b) && items.push([`primary${i}`, box(b)]));
        const nav = document.querySelector("header nav, header"); if (nav && vis(nav)) items.push(["nav", box(nav)]);
        // the landing scene is a full-width backdrop: what must not touch the copy is each object and label in it
        for (const id of ["hero-svg", "hero-svg-crop"]) {
          const svg = document.getElementById(id); if (!svg || !vis(svg)) continue;
          svg.querySelectorAll("#phone-left, #pigeonholes, #slab, #phone-right, #postmark, #brass-clock, text").forEach((el, i) => items.push([`hero:${el.id || "label" + i}`, box(el)]));
        }
        const hit = (a, b) => a.x < b.x + b.w - 1 && b.x < a.x + a.w - 1 && a.y < b.y + b.h - 1 && b.y < a.y + a.h - 1;
        const overlaps = [];
        for (let i = 0; i < items.length; i++) for (let j = i + 1; j < items.length; j++) {
          const [na, a] = items[i], [nb, b] = items[j];
          if ((na === "nav" || nb === "nav") && getComputedStyle(document.querySelector("header")).position !== "static") continue; // floating nav scrolls over content by design
          if (na.startsWith("hero:") && nb.startsWith("hero:")) continue; // parts of one drawing
          if (hit(a, b)) overlaps.push(`${na}x${nb}`);
        }
        const small = [...document.querySelectorAll("a, button, [role=button], input, select")].filter(vis)
          .map((el) => [el, el.getBoundingClientRect()]).filter(([el, r]) => (r.width < 44 || r.height < 44) && !el.closest("p, li, td, footer, .inline-link") && !/skip to content/i.test(el.textContent || ""))
          .map(([el, r]) => `${el.tagName.toLowerCase()}:${(el.getAttribute("aria-label") || el.textContent || "").trim().slice(0, 24)}(${Math.round(r.width)}x${Math.round(r.height)})`);
        return { hscroll: document.documentElement.scrollWidth > innerWidth + 1, overlaps, small: small.slice(0, 12) };
      });
      let axe = [];
      try {
        const r = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"]).analyze();
        axe = r.violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => `${v.id}(${v.nodes.length}): ${v.nodes[0]?.target?.join(" ")}`);
      } catch (e) { axe = ["axe failed " + e.message]; }
      const dir = `${ROOT}docs/captures/${vp}${theme === "dark" ? "-dark" : ""}`;
      mkdirSync(dir, { recursive: true });
      await page.screenshot({ path: `${dir}/${name}.png`, fullPage: true });
      const row = { vp, theme, route: name, errors, ...m, axe };
      report.push(row);
      const bad = errors.length || m.hscroll || m.overlaps.length || axe.length;
      console.log(`${bad ? "FAIL" : "ok  "} ${vp} ${theme} ${name}` + (bad ? ` ${JSON.stringify({ errors, h: m.hscroll, o: m.overlaps, axe })}` : "") + (m.small.length ? ` small:${m.small.length}` : ""));
      await page.close();
    }
    await ctx.close();
  }
}
await browser.close();
writeFileSync(`${ROOT}docs/ui-report.json`, JSON.stringify(report, null, 2));
const fails = report.filter((r) => r.errors.length || r.hscroll || r.overlaps.length || r.axe.length).length;
console.log(`ui-check: ${report.length} pages, ${fails} with problems`);
process.exit(fails ? 1 : 0);
