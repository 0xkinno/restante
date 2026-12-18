# Design pass 2 (from captures, 18 Dec 2026)

Second pass over the full-page captures after pass 1's fixes.

| Found | Where | Change |
|---|---|---|
| Every section below the hero was blank in captures, and would stay blank for a reader who prefers reduced motion: the reveal started at opacity 0 from the server render and never ran | landing, business | With reduced motion the reveal now animates straight to visible; the capture script scrolls through each page as a reader does |
| The hero glow reached 10% past the right edge, so full-page captures were 1488 px wide on a 1440 px screen | landing | The glow stays inside the page width |
| "secret: stays" was clipped at the card edge | landing, card 01 | Phone drawn further left so both labels fit |
| Undersized tap targets remaining after pass 1 | none | Check now passes with no target under 44 px |

Result: 126 pages (9 routes, 7 viewports, 2 themes), 0 with problems, no tap target under 44 px.
