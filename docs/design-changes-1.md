# Design pass 1 (from captures, 18 Dec 2026)

Captures: `docs/captures/<viewport>[-dark]/<route>.png`, report `docs/ui-report.json`, made by
`node scripts/ui-check.mjs` against the production build. First run: 18 pages checked at two viewports,
14 with problems. After this pass: 126 pages (9 routes, 7 viewports, 2 themes), 0 with problems.

| Found | Where | Change |
|---|---|---|
| Fiber text 3.9:1 on cards, 4.35:1 on paper | track postmark, post office slots, verify PASS, proof labels | `--fiber` light `#007E6D` to `#00655A` (4.9:1 on the darkest card) |
| Brass text 3.4:1 on waiting slots | post office | `--brass` light `#8E6C28` to `#735619` |
| Postmark text near the limit on cards | returned states | `--postmark` light `#C23A22` to `#A82F1A` |
| Hint text 3.6:1 on the off screen | phone, "press the side button" | `#5d677b` to `#8a93a6` |
| Faded time under the stamp (opacity 0.8) | track | full opacity |
| Live record card turned light in the dark theme, so fiber text sat on cream (1.1:1) | landing hero | the card keeps its navy background in both themes |
| Horizontal scroll from the hero glow | landing, all widths | `overflow-x: clip` on `html` and `body` |
| Long hashes pushed the verify cards wide on phones | verify, 390 px | `min-w-0` on the check text |
| Scrollable tables and records not reachable by keyboard | landing, post office, proof, verify | `tabIndex=0`, `role=region` and a label on each scroll container |
| Phone power button was a 12 x 64 px target | phone, try | 44 x 84 px tap area around the same 12 px button |
| Nav links 38 px tall | every page, desktop | 44 px minimum height |
| Delivery chips 28 px tall | verify | 44 px minimum height |
| "My's phone" on the visitor's own phone | phone/new | "My phone", and "Switch your phone on" for screen readers |
