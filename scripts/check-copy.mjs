// House style: fails on emoji, em or en dashes, hype words, and the persona word, in README, docs and apps/web.
// EVIDENCE.md is the one place the persona disclosure lives, so the persona word is allowed there only.
import { readFileSync, readdirSync, statSync, existsSync } from "node:fs";
import { join, relative } from "node:path";

const ROOT = new URL("..", import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1");
const TARGETS = ["README.md", "docs", "apps/web/app", "apps/web/components", "apps/web/lib", "PROOF.md", "JUDGE.md", "MILESTONE.md", "SUBMISSION_CKBOOST.md", "EVIDENCE.md", "DESIGN.md", "THESIS.md", "MOMENT.md", "RISK.md", "FINDINGS.md", "DISCOVERY.md", "PLATFORM_PROBE.md", "SDK_SURFACE.md", "SPONSOR_INTEL.md", "RULES_EXTRACT.md", "REDTEAM_LOG.md", "PROGRESS.md"];
const EXT = /\.(md|tsx?|mjs|css|json|svg|html)$/;
const HYPE = ["revolutionary", "revolutionize", "seamless", "seamlessly", "game-changer", "game-changing", "cutting-edge", "unleash", "empower", "empowering", "effortless", "effortlessly", "blazing", "groundbreaking", "next-gen", "next generation", "supercharge", "world-class", "best-in-class", "disrupt", "disruptive", "magical", "delightful", "innovative", "state-of-the-art", "synergy", "paradigm", "frictionless", "lightning-fast", "unparalleled", "mind-blowing", "insanely"];
const PERSONA = /\bfictio(nal|us)\b|\bfictitious\b/i;
const EMOJI = /[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B50}\u{2B55}\u{1F1E6}-\u{1F1FF}\u{FE0F}]/u;
const DASH = /[\u2013\u2014]/;

function* walk(p) {
  if (!existsSync(p)) return;
  if (statSync(p).isDirectory()) { for (const f of readdirSync(p)) if (!["node_modules", ".next", "captures"].includes(f)) yield* walk(join(p, f)); }
  else if (EXT.test(p)) yield p;
}
const bad = [];
for (const t of TARGETS) for (const f of walk(join(ROOT, t))) {
  const rel = relative(ROOT, f).replace(/\\/g, "/");
  if (rel === "docs/FACTS.json" || rel.endsWith("facts.json")) continue;
  readFileSync(f, "utf8").split("\n").forEach((line, i) => {
    const at = `${rel}:${i + 1}`;
    if (DASH.test(line)) bad.push(`${at} em or en dash`);
    if (EMOJI.test(line)) bad.push(`${at} emoji`);
    if (rel !== "EVIDENCE.md" && PERSONA.test(line)) bad.push(`${at} persona word`);
    for (const w of HYPE) if (new RegExp(`\\b${w}\\b`, "i").test(line)) bad.push(`${at} hype word "${w}"`);
  });
}
// Consumer screens never call the product infrastructure, an LSP or a relay.
for (const f of walk(join(ROOT, "apps/web/app"))) {
  const rel = relative(ROOT, f).replace(/\\/g, "/");
  if (/\/(proof|business|verify|post-office)\//.test(rel)) continue;
  readFileSync(f, "utf8").split("\n").forEach((line, i) => {
    if (/^\s*(import|\/\/|\*)/.test(line)) return;
    if (/>[^<]*\b(infrastructure|LSP|relay)\b[^<]*</i.test(line)) bad.push(`${rel}:${i + 1} consumer screen says infrastructure, LSP or relay`);
  });
}
if (bad.length) { console.error(bad.join("\n")); console.error(`check-copy: ${bad.length} problem(s)`); process.exit(1); }
console.log("check-copy: clean");
