import { chromium } from "playwright";
const out = process.argv[2];
const b = await chromium.launch();
for (const [w, h] of [[1440, 900], [1920, 1080], [1280, 800], [390, 844]]) {
  const p = await (await b.newContext({ viewport: { width: w, height: h } })).newPage();
  const errs = []; p.on("pageerror", (e) => errs.push(String(e))); p.on("console", (m) => m.type() === "error" && errs.push(m.text()));
  await p.goto("http://localhost:3005/", { waitUntil: "networkidle" }); await p.waitForTimeout(1200);
  const r = await p.evaluate(() => {
    const box = (el) => { const r = el.getBoundingClientRect(); return { x: r.x, y: r.y, r: r.right, b: r.bottom }; };
    const svg = document.querySelector("#hero-svg"); const visible = svg && svg.getBoundingClientRect().width > 0;
    const objs = visible ? ["#phone-left", "#pigeonholes", "#slab", "#phone-right", "#postmark", "#hero-svg text"].flatMap((s) => [...svg.querySelectorAll(s.replace("#hero-svg ", ""))].concat(s.startsWith("#hero-svg ") ? [] : [svg.querySelector(s)]).filter(Boolean)).map((e) => ({ id: e.id || e.textContent.slice(0, 20), ...box(e) })) : [];
    const texts = [...document.querySelectorAll("[data-hero-copy] h1, [data-hero-copy] p, [data-hero-copy] a, [data-hero-copy] pre")].map((e) => ({ t: e.tagName, ...box(e) }));
    const hit = [];
    for (const o of objs) for (const t of texts) if (o.x < t.r && o.r > t.x && o.y < t.b && o.b > t.y) hit.push(`${o.id} x ${t.t}`);
    const sec = document.querySelector("[data-hero-copy]").closest("section").getBoundingClientRect();
    return { hit, objMinX: Math.min(...objs.map((o) => o.x)), textMaxX: Math.max(...texts.map((t) => t.r)), heroH: sec.height, objs: objs.map(o=>[o.id,Math.round(o.x),Math.round(o.y),Math.round(o.r),Math.round(o.b)]), hscroll: document.documentElement.scrollWidth > innerWidth };
  });
  console.log(w, JSON.stringify({ hit: r.hit, objMinX: r.objMinX, textMaxX: r.textMaxX, heroH: r.heroH, hscroll: r.hscroll }), errs.slice(0, 3));
  if (w === 1440) console.log(JSON.stringify(r.objs));
  await p.screenshot({ path: `${out}/home-${w}.png` });
  await p.close();
}
await b.close();
