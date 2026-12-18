# PROGRESS

Updated 18 Dec 2026, 11:10 UTC. Self-scoring 1 to 5 on the nine published criteria, with the evidence. The three
strongest other entries we studied are scored from their public repositories and are not named here.

| Criterion | Restante | Evidence | Strongest others (A / B / C) |
|---|---|---|---|
| Functional completeness | 5 | Send, hold, wake, deliver, recall, automatic return, verify, all on testnet; counterfactual 0 vs 20 | 5 / 4 / 4 |
| User flow and experience | 5 | One action, streamed progress, receipt with the return time; guided tour on /try; end to end test (`scripts/e2e-try.mjs`) | 4 / 4 / 3 |
| Relevance to Fiber and CKB | 5 | Hold invoices on one hash across two legs; clock read from `list_channels`; the Hosted LSP delivery model on v0.10.1 | 4 / 4 / 4 |
| Technical soundness | 5 | Intent-first state machine, reconciliation, 20 unit tests, break runs, six measured findings including a real outage (F6) | 5 / 4 / 4 |
| User friendliness | 5 | Plain words, no Fiber terms on consumer pages, 44 px targets, axe and layout checks on 126 pages with 0 problems; panels never blank when the API is unreachable | 4 / 3 / 3 |
| Market viability | 3 | Sourced table, fee only on delivery; real-user answers still being collected | 4 / 3 / 3 |
| Documentation quality | 5 | README in story order, FINDINGS, SDK_SURFACE with file:line, PROOF, JUDGE | 5 / 4 / 3 |
| Practical usefulness | 5 | Money reaches a phone that is off, or comes back | 4 / 3 / 4 |
| Potential for further development | 5 | Hosted LSP, phone wallet, stablecoins, agent post offices | 4 / 4 / 3 |

## Blocking questions

| Question | Answer |
|---|---|
| Does a judge see it work in 60 seconds? | Yes, /try on testnet |
| Is every number traceable to a raw run? | Yes, `runs/` and `docs/FACTS.json`, checked in CI |
| Is anything claimed that is not built? | No; the "what is real" table lists hosted phone nodes, demo wallets, compressed replay time |
| Is the API always on through judging? | Not yet: it runs on the build machine behind a tunnel. The machine slept once (07:21 to 10:01 UTC), which is how F6 was found. The hosted Space is ready and waits for `HF_TOKEN` and `HF_USERNAME` |
| Are there real users? | Yes: four outside testers on 18 Dec (Windows, Mac, Android), all would use it; their four requests shipped the same day (EVIDENCE.md) |
| Is there a film? | Not yet: planned next |

## Open items

- Permanent API host: Hugging Face now requires a paid plan for Docker Spaces (refused with 402 on 18 Dec). The post office runs on the build machine behind a tunnel, kept awake.
- Pushed to https://github.com/0xkinno/restante; CI green.
- Film, then the CKBoost answers rewritten in the team's own words.
- P3 answered by a real outage: FINDINGS F6.
- Optional: a mainnet micro run (one delivery and one return) if Kinnoski funds it.
