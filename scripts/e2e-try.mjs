// End to end on /try against the running build and the real post office:
//   1. phone off, send 1 CKB, expect "Waiting"; 2. press the side button, expect Delivered;
//   3. phone off again, send, press Recall, expect Recalled. WEB=http://localhost:3005 node scripts/e2e-try.mjs
import { chromium } from "playwright";
const WEB = process.env.WEB ?? "http://localhost:3005";
const b = await chromium.launch();
const p = await (await b.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
const errs = []; p.on("pageerror", (e) => errs.push(String(e))); p.on("console", (m) => m.type() === "error" && errs.push(m.text()));
const t0 = Date.now(); const log = (s) => console.log(`${((Date.now() - t0) / 1000).toFixed(1)}s ${s}`);
await p.goto(WEB + "/try", { waitUntil: "networkidle" });
const power = p.getByRole("button", { name: /Switch .* phone (on|off)/ });
const ensure = async (on) => { const pressed = (await power.getAttribute("aria-pressed")) === "true"; if (pressed !== on) { await power.click(); for (let i = 0; i < 180 && (await power.getAttribute("aria-pressed")) !== String(on); i++) await p.waitForTimeout(500); }
  if ((await power.getAttribute("aria-pressed")) !== String(on)) throw new Error(`phone did not switch ${on ? "on" : "off"}`);
  await p.waitForFunction(() => !document.querySelector("button[aria-label*='phone']")?.disabled, null, { timeout: 60_000 }); };
await ensure(false); log("phone off");
await p.getByRole("button", { name: /^Send 1 CKB$/ }).click();
await p.getByText(/Waiting for/).first().waitFor({ timeout: 60_000 }); log("held: waiting for the phone");
await power.click(); log("side button pressed");
await p.getByText("DELIVERED", { exact: false }).first().waitFor({ timeout: 120_000 }); log("DELIVERED stamp");
await p.screenshot({ path: "runs/e2e-delivered.png" });
await ensure(false); log("phone off again");
await p.getByRole("button", { name: /^Send 1 CKB$/ }).click();
await p.getByRole("button", { name: "Recall" }).waitFor({ timeout: 60_000 });
await p.getByRole("button", { name: "Recall" }).click(); log("recall pressed");
await p.getByText(/Recalled|RETURNED/).first().waitFor({ timeout: 60_000 }); log("recalled");
console.log(errs.length ? `console errors: ${errs.join(" | ")}` : "no console errors");
await b.close();
