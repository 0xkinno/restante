# DESIGN

An editorial magazine about a post office for money. Warm paper, navy ink, one fiber glow, one postmark
red. Calm and exact, like a printed postal ledger. The hero is an isometric post office of pigeonholes,
drawn by hand in SVG.

## Tokens (`apps/web/app/globals.css`)

| Token | Light (Paper) | Dark (Night post) | Role |
|---|---|---|---|
| `--paper` | `#F3EFE6` | `#0A1426` | page background |
| `--paper-2` | `#E9E3D6` | `#0F1C33` | cards, insets |
| `--ink` | `#0B1B3A` | `#E9E4D8` | text, rules |
| `--ink-2` | `#4A5670` | `#97A3BA` | secondary text |
| `--fiber` | `#007E6D` text-safe, glow `#00C2A8` | `#2EF2D0` | the one live accent: held money, live lines |
| `--postmark` | `#C23A22` | `#FF6A4D` | only "returned" and the power-off state |
| `--brass` | `#8E6C28` | `#D8B46A` | waiting and clock states |

The light-theme fiber, postmark and brass are darkened from the first draft (`#00C2A8`, `#D9452B`,
`#B08A3E`) so text in those colours passes WCAG AA 4.5:1 on paper. The bright fiber survives as
`--fiber-glow` for glows, lines and fills, where contrast rules do not apply.

Glow: `0 0 0 1px` fiber at 40% plus a soft 40 px fiber shadow. Paper grain: SVG `feTurbulence` noise at
about 3.5% over the page, and a faint radial fiber glow behind the hero.

## Type

- Display: Instrument Serif, italic for the one emotional word ("switched *off*").
- UI and body: Geist. Numbers, hashes, labels: Geist Mono, uppercase, tracked 0.12em.
- Scale: 12, 14, 16, 18, 22, 28, 40, 56, 80 px. Line height 1.1 display, 1.55 body.

## Mark and ornament

- Mark: a postmark ring (two circles, wavy cancellation lines) with a fiber dot. `apps/web/public/brand/mark.svg`.
- Hairline rules, perforated card edges, numbered sections (01 to 07 in Geist Mono), tracked labels.
- Signature motion, once per delivery: the postmark stamp lands on the envelope (scale 1.4 to 1, rotate
  -8 to -3 degrees, spring, blur 2 px to 0). DELIVERED in fiber, RETURNED TO SENDER in postmark red.

## Screens

| Route | What it is |
|---|---|
| `/` | Landing: capsule nav, hero with the live last delivery card and the post office SVG, then 01 problem, 02 how it works, 03 the clock, 04 live post office, 05 proof, 06 business, 07 what is real |
| `/try` | The judge door: sender panel and Mama's phone side by side; guided tour (`?tour=1`) |
| `/send` | The sender's page |
| `/phone/[id]` | The recipient's phone: a CSS phone with a real power button, boot lines streamed from the node, envelopes |
| `/track/[id]` | One delivery: postmark timeline and the return clock |
| `/post-office` | Pigeonholes: every held payment as a lit slot |
| `/verify` | The browser recomputes the hash and the clock for any delivery |
| `/proof` | Every measured number with its run |
| `/business` | Fee, market, go to market, roadmap |

## Motion

framer-motion for reveals (opacity 0 to 1, y 24 to 0, once, 0.5 s), card glow following the pointer,
the stamp. Lenis smooth scroll on the landing page only. `prefers-reduced-motion` turns off the dash
flow, the float and the smooth scroll.

## Copy

Plain, warm, short. "Waiting for Mama. Returns Fri 18:40 if her phone stays off." Consumer screens never
say LSP, relay, TLC or infrastructure; those words live on `/proof` and in the README's technical part.

## Checks

Playwright Chromium at 390x844, 412x915, 768x1024, 1024x1366, 1280x800, 1440x900 and 1920x1080, both
themes: full-page capture, zero console errors, no horizontal scroll, no overlap between the headline,
primary buttons, nav and hero SVG, tap targets of at least 44 px, axe-core with no serious or critical
violations. Captures in `docs/captures/<viewport>/`. Design passes logged in `docs/design-changes-1.md`
and `docs/design-changes-2.md`.
