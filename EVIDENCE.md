# EVIDENCE

## About the people in the story

Ifeoma (a nurse in Lagos) and her mother (outside Nsukka) are personas, not real customers. They stand for
a situation the market table documents: grid collapses, banded supply, phones that go dark. Their names
appear in the app's demo wallets (`ifeoma`) and the demo phone (`mama`). This is the only place the
persona disclosure is made.

## What is measured, and where

| Claim | Evidence |
|---|---|
| Plain Fiber fails to an off phone; Restante delivers | `runs/counterfactual-*.json` |
| Deliveries follow a real supply schedule; nothing lost | `runs/replay-*.json` (compressed time, labelled) |
| Break runs | `runs/break-*.json` |
| Probes P1 to P7 | `runs/probe-*.json`, answers in FINDINGS.md |
| Channels and funding | `infra/fnn/channels.json`, explorer links |
| Totals since launch | `/stats`, `docs/FACTS.json` |

## User validation

Four people outside the team tried the live app on 18 December 2026, on their own devices, following a
written guide: switch the phone off, send 1 CKB, switch it on and watch it land, send again and recall,
read a tracking page, verify a delivery, and optionally set up their own phone as the recipient. They
answered five questions. They asked to stay anonymous, so they are listed by number and device. Answers
are quoted as given, shortened only for length.

| | Device and browser | Before, and after | Confused by | Would they use it? | One change |
|---|---|---|---|---|---|
| 1 | Windows 11 laptop, Chrome | "another payment app with a delayed-transfer feature"; after: "ensuring money reaches someone even when their phone is offline, without putting the payment at risk" | how the waiting period relates to the automatic refund | Yes: "sending money to relatives in areas where electricity and network availability are unpredictable" | make the return deadline more prominent before confirming |
| 2 | MacBook, Safari | "a wallet for storing pending transfers"; after: it "coordinates delivery between two phones, with the recipient's device holding the key" | why the keys are made on the recipient's device | "Definitely": parents who "experience frequent power outages" | explain the recipient setup before the keys are made |
| 3 | Windows 11 laptop, Edge | "a normal money transfer platform"; after: payments "remain secured while waiting" and delivery or return happens "without requiring someone to monitor it" | live post office activity versus recorded deliveries | Yes: "emergency transfers" and relatives who are "temporarily unreachable" | make the live indicator and its last-updated time more noticeable |
| 4 | Android phone, Chrome | "simply queue a transfer"; after: "secured, delivered when the recipient's phone wakes, or returned automatically" | what was happening while the device keys were made | Yes: family whose phones "run out of battery or become unavailable during power outages" | a clear confirmation when the phone is ready to receive |

All four said they or their family would use it, and all four named the same use: family whose phones are
off because of power. Nobody found a control that did nothing.

### What we changed because of them

| Tester | Asked for | Changed, same day |
|---|---|---|
| 1 | the return deadline before confirming | `/try` and `/send` now show "If her phone stays off, it comes back to you by Sat 17:26" above the Send button, updated as the wait changes |
| 2, 4 | an explanation before the keys are made | `/phone/new` now explains, in three steps, why the secret is made on the phone, and makes the keys only when you press the button |
| 4 | a confirmation that the phone is ready | after setup the phone page says "Set up. This phone is ready to receive." |
| 3 | a clearer live indicator | the post office shows "Live", how many payments are waiting, and "updated 3 s ago"; when nothing is waiting it says so, instead of looking like a recording |

The receipt on `/try` was also redrawn as a clear ledger (amount, recipient, return time) after a review of
the same session found the perforated edge made its text hard to read.
