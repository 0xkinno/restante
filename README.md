# Restante

[![Live](https://img.shields.io/badge/live-restante-007E6D)](https://restante-nu.vercel.app)
[![CI](https://github.com/0xkinno/restante/actions/workflows/ci.yml/badge.svg)](https://github.com/0xkinno/restante/actions/workflows/ci.yml)
[![MIT](https://img.shields.io/badge/licence-MIT-8E6C28)](LICENSE)
[![Fiber testnet](https://img.shields.io/badge/Fiber-testnet-C23A22)](https://www.fiber.world/docs)

**Send money to a phone that's switched off.**

![Restante landing page](docs/captures/1440x900/landing.png)

Poste restante is the old post office service: a letter for someone with no fixed address waits at the
counter until they walk in with ID, and goes back to the sender if nobody collects it. Restante does the
same with a Fiber payment. It waits, locked, at a Fiber node, lands the moment the recipient's phone comes
back, and returns to the sender if it never does.

| | |
|---|---|
| Live app | https://restante-nu.vercel.app |
| Try it in 60 seconds | https://restante-nu.vercel.app/try |
| Film | `NEXT_PUBLIC_FILM_URL` (added when published) |
| The post office, live | https://restante-nu.vercel.app/post-office |
| Proof | https://restante-nu.vercel.app/proof |
| Verify a delivery in your browser | https://restante-nu.vercel.app/verify |
| API health and stats | `<API>/health`, `<API>/stats` (the API address is in the live app's footer) |
| Submission | CKBoost, Show Me the Use Case: Fiber Network Product Hackathon |

| | |
|---|---|
| ![Try](docs/captures/1440x900/try.png) | ![Phone](docs/captures/390x844/phone.png) |
| ![Track](docs/captures/1440x900/track.png) | ![Post office](docs/captures/1440x900/post-office.png) |

## The problem

It is 7:40 pm in Lagos and it is payday. Ifeoma, a nurse, sends money for her mother's market stock. Her
mother lives outside Nsukka, and her phone has been off since the evening outage. On a payment channel
network the payment simply fails: the receiver has to be online when it arrives. Her mother has no bank
account. With cash, a cousin travels.

This is not an edge case. Every number below was read on the linked page.

| Number | What it is | Source |
|---|---|---|
| 12 | Nigeria's national grid collapses and disturbances in 2024 | [The Guardian Nigeria](https://guardian.ng/?p=2492578) |
| 4 hours | Minimum daily supply promised to the lowest tariff band (Band E); Band D is 8 hours | [NERC tariff bands A to E](https://nerc.gov.ng/faq/electricity-tariffs) |
| 32.8 | Power outages a Nigerian firm sees in a typical month (2014 survey) | [World Bank Enterprise Surveys](https://ourworldindata.org/grapher/power-outages-in-firms-per-month) |
| 25% | Share of people in Sub-Saharan Africa using mobile internet (2025) | [GSMA State of Mobile Internet Connectivity 2025](https://www.gsma.com/somic/wp-content/uploads/2025/09/The-State-of-Mobile-Internet-Connectivity-2025-Overview-Report.pdf) |
| close to 9% | Average cost of sending $200 to Sub-Saharan Africa (Q1 2025); global average 6.49% | [World Bank Remittance Prices Worldwide](https://remittanceprices.worldbank.org/sites/default/files/rpw_main_report_and_annex_q125_1_0.pdf) |

## The solution

1. Mama's phone makes a secret and keeps it. Only its hash leaves the phone.
2. Ifeoma sends. The payment is held at the post office, a Fiber node, locked to that hash. Nobody there
   can take it, because only the secret opens it.
3. When Mama's phone comes back, the post office sends the payment on to it, locked to the same hash.
   The phone opens it with its secret, and that same secret is what lets the post office collect from
   Ifeoma. Delivered.
4. If the phone does not come back before the return time, the held payment is cancelled and the money
   is back with Ifeoma in seconds. No fee.

**What the recipient receives**: the money, and a receipt that proves it (the secret matches the hash).
**What the sender controls**: how long it waits (1 hour, 1 day, 3 days, 7 days), and a Recall button
until it lands. The receipt shows the exact return time, worked out from the real channel.

> Money sent through Restante reaches the right phone or comes back to the sender. No one in between,
> including Restante, can keep it.

No AI decides anything here. Code computes the clock; the phone holds the key.

## Explore in 2 minutes

1. **60 seconds.** Open [/try](https://restante-nu.vercel.app/try). Mama's phone is off: its Fiber node is
   really stopped. Press **Send 1 CKB**. The receipt says "Waiting for Mama" with the return time. Press
   the phone's side button. Watch it boot, the post office send, and the envelope open: Delivered.
2. Switch the phone off, send another and press **Recall**. It comes back.
3. Open [/verify](https://restante-nu.vercel.app/verify), pick a delivery, and your browser recomputes
   `ckb_hash(secret) == payment_hash` and the return clock.
4. Be the recipient yourself: open [/phone/new](https://restante-nu.vercel.app/phone/new) on your phone. The
   secrets are made in your browser and never leave it.
5. Open [/proof](https://restante-nu.vercel.app/proof) for every number below, with its raw run.

## How it works

```mermaid
flowchart LR
  subgraph S["Ifeoma's phone (Lagos)"]
    SW["Restante app<br/>sender wallet"]
  end
  subgraph R["Mama's phone (Nsukka)"]
    RW["Restante app<br/>secret kept on the phone"]
  end
  subgraph P["The post office (Fiber node + Restante API)"]
    API["Delivery clerk<br/>state machine + return clock"]
    POST[("fnn: post")]
    DB[("delivery record<br/>SQLite")]
  end
  RW -- "1. hash only (never the secret)" --> API
  SW -- "2. leg 1: hold invoice on that hash" --> POST
  POST -. "held: Deferred" .-> DB
  RW -- "3. phone wakes" --> API
  POST -- "4. leg 2: same hash" --> RN[("fnn: mama")]
  RW -- "5. secret settles leg 2" --> RN
  POST -- "6. same secret settles leg 1" --> SW
  API -- "or: return clock passes, cancel leg 1" --> SW
```

```mermaid
sequenceDiagram
  autonumber
  participant M as Mama's phone
  participant I as Ifeoma's wallet
  participant P as Post office (fnn)
  participant N as Mama's node (fnn)
  M->>M: make secret S, keep it; H = ckb_hash(S)
  M->>P: register receive slot H (hash only)
  Note over M,N: power cut: phone and node go dark
  I->>P: leg 1: pay hold invoice on H (amount + fee)
  P->>P: Received. Read TLC expiry. Compute return clock. State Deferred
  alt phone wakes before the return clock
    M->>P: I'm back
    P->>N: leg 2: new_invoice on the same H, send_payment
    N-->>M: leg 2 Received
    M->>N: settle with S
    N-->>P: payment Success, preimage S
    P->>P: settle leg 1 with S
    P-->>I: Success + S (the receipt)
  else the return clock passes
    P->>P: cancel leg 1
    P-->>I: Failed: InvoiceCancelled. Money back in seconds. Fee not charged
  end
```

Delivery states. The names mirror the delivery states in Fiber's Hosted LSP design
([`docs/lsp.md`](https://github.com/nervosnetwork/fiber/blob/v0.11.0-rc2/docs/lsp.md) at v0.11.0-rc2):

```
Addressed         the phone has issued a receive slot (hash only)
Deferred          leg 1 held at the post office; phone offline; waiting
Dispatching       the phone is back; leg 2 invoice made on the same hash
InFlight          leg 2 sent; the phone opens it with its secret
SettlingUpstream  the post office has the secret; settling leg 1
Succeeded         delivered; the sender's payment shows Success with the secret
Failed            returned: leg 1 cancelled (return clock, recall, or permanent failure)
```

Every transition is written to SQLite before the call that causes it, every transition is idempotent,
one lock per payment hash, and on restart every open record is reconciled with the nodes before acting.
Code: `packages/post/src/relay.ts`, tests in `packages/post/test/relay.test.ts`.

## The clock

A held Fiber payment cannot wait forever. The receiving node gives it back automatically 161 minutes
before its TLC expiry (fnn v0.10.1), and the second leg needs its own time to settle. So:

```
leg1_tlc_expiry   read from list_channels at the post office once leg 1 is held
FAILBACK          161 min    the node's own fail-back margin
LEG2_BUDGET       79 min     leg 2's 4 h delta minus FAILBACK
SAFETY            15 min

last_dispatch_at  = leg1_tlc_expiry - FAILBACK - LEG2_BUDGET - SAFETY
return_at         = min(sender's chosen wait, last_dispatch_at)
```

The post office returns the payment at `return_at`, and refuses to send leg 2 after `last_dispatch_at`
(fail closed). Code: `packages/post/src/clock.ts`, ten unit tests.

**What we found.** Everyone assumes a held payment can wait as long as its invoice says. We measured the
TLC expiry at the post office and it was exactly
<!--fact:probes.measuredExpiryMinusRequestedMs-->14,400,011<!--/fact--> ms (4 hours) later than the
`final_tlc_expiry_delta` the sender asked for: on a one-hop payment the channel's own `tlc_expiry_delta`
is added. The invoice does not tell you the real window; the channel does. Restante reads it from
`list_channels` for every payment and prints the result on the receipt. Details in
[FINDINGS.md](FINDINGS.md) and [DISCOVERY.md](DISCOVERY.md).

## How Restante uses Fiber

| Fiber RPC | Where | Why |
|---|---|---|
| `new_invoice` with `payment_hash` only (hold invoice) | `packages/fiber/src/rpc.ts:112` | Leg 1 at the post office and leg 2 at the phone, on the same hash |
| `send_payment` with `final_tlc_expiry_delta`, `tlc_expiry_limit` | `packages/fiber/src/rpc.ts:138` | Both legs, with explicit expiries |
| `settle_invoice` | `packages/fiber/src/rpc.ts:132` | Phone opens leg 2; the same secret then settles leg 1 |
| `cancel_invoice` | `packages/fiber/src/rpc.ts:135` | The return |
| `get_invoice`, `get_payment` | `packages/fiber/src/rpc.ts:131`, `:146` | Held or not; the secret arriving |
| `list_channels` | `packages/fiber/src/rpc.ts:103` | The real TLC expiry for the return clock |
| `connect_peer`, `list_peers`, `node_info`, `open_channel` | `packages/fiber/src/rpc.ts:100` to `:106` | Waking the phone; health; set-up |

Full table with every call site: [SDK_SURFACE.md](SDK_SURFACE.md). Versions: fnn v0.10.1 (`d9b6bbd`),
Fiber testnet, `@ckb-ccc/core` for `ckb_hash`. Not used, so not claimed: pubsub, multi-path payments,
watchtowers, cross-chain hubs, the browser node.

Restante runs the delivery model Hosted LSP formalises on fnn v0.10.1 today, and is built to move onto
Hosted LSP when it leaves release candidate.

Seven nodes on testnet, six channels, every funding transaction on the explorer:
[`infra/fnn/channels.json`](infra/fnn/channels.json).

## Measured

All numbers come from `docs/FACTS.json`, generated from the delivery record and `runs/*.json` by
`pnpm facts`. CI fails if a number here differs from it.

**Counterfactual.** <!--fact:counterfactual.sends-->20<!--/fact--> sends of 1 CKB to the same phone while
it is off. Plain Fiber `send_payment`: <!--fact:counterfactual.plainDelivered-->0<!--/fact--> delivered,
every one failing with `PathFind error: no path found`. Restante:
<!--fact:counterfactual.restanteDelivered-->20<!--/fact--> delivered, all of them within
<!--fact:counterfactual.wakeToAllSettledMs-->5,677<!--/fact--> ms of the phone being switched on.

**Supply-band replay.** The phone is switched on and off on a schedule built from NERC supply bands
(8 hours of supply a day, then a day with none, as on a grid collapse day). Time is compressed: one hour
plays as one minute. <!--fact:replay.sends-->42<!--/fact--> sends:
<!--fact:replay.delivered-->29<!--/fact--> delivered, <!--fact:replay.returned-->13<!--/fact--> returned
at their clock, <!--fact:replay.lost-->0<!--/fact--> lost, <!--fact:replay.early-->1<!--/fact--> returned
early, <!--fact:replay.late-->0<!--/fact--> returned late;
<!--fact:replay.matchesModel-->38<!--/fact--> matched what the schedule predicted.

**Since launch** (durable totals, `/stats`): <!--fact:stats.deliveries-->85<!--/fact--> deliveries,
<!--fact:stats.delivered-->63<!--/fact--> delivered, <!--fact:stats.returned-->20<!--/fact--> returned,
<!--fact:stats.lost-->0<!--/fact--> lost, <!--fact:stats.deliveredLate-->0<!--/fact--> delivered after
their return time. From the post office sending leg 2 to delivered: p50
<!--fact:stats.wakeToLandedMs.p50-->1,608<!--/fact--> ms, p95
<!--fact:stats.wakeToLandedMs.p95-->2,067<!--/fact--> ms. Power button to delivered, measured once end
to end: <!--fact:probes.wakeToLandedMs-->5,332<!--/fact--> ms.

**Both error directions.** A payment that should have landed but came back: counted in the replay as a
mismatch against the schedule. A payment delivered after its return time: counted in `/stats` as
`deliveredLate`, and must stay 0.

**Cost per delivery.** Fee 0.5% of the amount, charged only on delivery. On-chain cost: the channel
opening transactions in `infra/fnn/channels.json`, shared by every delivery through that channel. On
direct channels there is no routing fee.

## Break it yourself

| Run | What happens | Command |
|---|---|---|
| Wrong secret | Refused by the API and by the phone's own node; the payment stays in flight | `pnpm tsx scripts/proof/breaks.ts wrong-secret` |
| Double wake | Two wakes at once and a third mid-flight: one leg 2, delivered once | `pnpm tsx scripts/proof/breaks.ts double-wake` |
| Never wakes | The phone stays off; returned at its return time; nothing left the sender | `pnpm tsx scripts/proof/breaks.ts never-wakes` |
| Late wake | The phone wakes after the return time; nothing is sent to it | `pnpm tsx scripts/proof/breaks.ts late-wake` |
| Post office restart | Node and API killed with 5 payments held; all 5 still deliver | `pnpm tsx scripts/proof/breaks.ts post-restart` |
| Unattended return | Left alone for an hour; every payment comes back on its own clock | `pnpm tsx scripts/proof/breaks.ts unattended` |
| Unattended delivery | A timer wakes the phone at a random time; it lands with nobody watching | `pnpm tsx scripts/proof/breaks.ts unattended-land` |

Fault switch for the API: `RESTANTE_FAULT=late-dispatch` (the clerk believes it is too late to send and
must return instead), `wrong-secret` (the clerk tries to settle with a wrong secret; the node refuses),
`slow-wake` (leg 2 is delayed 20 s), `kill-post` (the API exits 45 s after start). Results of each run
are on [/proof](https://restante-nu.vercel.app/proof) and in `runs/break-*.json`.

## What is real and what is not

| Part | Status |
|---|---|
| Fiber testnet nodes, channels and payments | Real. Seven fnn v0.10.1 nodes, funding transactions on the explorer |
| "Phone off" | Real. The phone's Fiber node process is stopped; a payment to it fails, as the counterfactual shows |
| The secret | Real. Made in the recipient's browser (or the test script acting as the phone), stored there, only the hash sent |
| The recipient's node | Hosted in this build. The phone hands the secret to its hosted node at the moment of delivery |
| Sender wallets | Demo wallets (`ifeoma`, `sender2`) on the post office host. A sender with their own fnn node can pay leg 1 directly |
| Replay timing | Compressed: one hour plays as one minute, labelled wherever it is shown |
| Cash in and cash out | Not built. Needs a licensed partner |
| Mainnet | Not used. Testnet only |

## Business

- **Fee only on delivery**: 0.5% of the amount. A returned payment costs nothing.
- **Where the fee comes from**: leg 1 carries amount plus fee to the post office; leg 2 carries the amount.
- **Who runs post offices**: Restante first, then POS agents and phone-charging kiosks that already serve
  offline villages, earning the fee.
- **Go to market**: (1) diaspora and city-to-village senders in Nigeria; (2) agent networks in Indonesia's
  remote regions; (3) any Fiber wallet that wants its users to receive while offline.
- **Roadmap**: move onto Hosted LSP when it leaves release candidate; a phone wallet with the Fiber node
  inside the app; stablecoin (RUSD) deliveries; agent-run post offices; an SMS alert when money is waiting.
- **Regulation**: Restante never pools money; money transmission licensing still applies past a pilot.

More on [/business](https://restante-nu.vercel.app/business).

## Judging criteria

| Criterion | Where to look |
|---|---|
| Functional completeness | [/try](https://restante-nu.vercel.app/try): full send, hold, wake, deliver and return on testnet |
| User flow and experience | /try, /send, /phone, /track: one action, streamed progress, receipt with the return time |
| Relevance to Fiber and CKB | Hold invoices on one hash across two legs; clock from `list_channels`; [SDK_SURFACE.md](SDK_SURFACE.md) |
| Technical soundness | Intent-first state machine, reconciliation on restart, 20 unit tests, break runs above |
| User friendliness | Plain words on every screen; no Fiber terms on consumer pages |
| Market viability | Sourced market table; fee only on delivery; /business |
| Documentation quality | This file, [FINDINGS.md](FINDINGS.md), [PROOF.md](PROOF.md), [JUDGE.md](JUDGE.md) |
| Practical usefulness | Money reaches a phone that is off, or comes back. Nobody can keep it |
| Potential for further development | Hosted LSP, phone wallet, stablecoins, agent post offices |

## Run it yourself

```bash
git clone https://github.com/0xkinno/restante && cd restante
pnpm install
pnpm test            # clock, state machine and verifier on an in-memory fake network: no nodes needed
pnpm facts           # regenerates docs/FACTS.json from runs/ and the delivery record
```

Full stack on testnet (Node 22.13 or later):

```bash
cp .env.example .env.local                # fill FIBER_SECRET_KEY_PASSWORD
pnpm tsx scripts/keys.ts                  # node keys (kept outside git) and testnet addresses
pnpm tsx scripts/faucet.ts                # testnet CKB for every node
pnpm tsx scripts/nodes.ts start           # seven fnn nodes, RPC on 127.0.0.1 only
pnpm tsx scripts/split-cells.ts && pnpm tsx scripts/channels.ts
pnpm post                                 # the post office API on 127.0.0.1:8790
pnpm web                                  # the web app on localhost:3000
```

## Repository

```
apps/web        the web app (Next.js)
apps/post       the post office API and node supervisor
packages/fiber  Fiber RPC client, ckb_hash, TLC reader
packages/post   return clock, delivery state machine, verifier (shared by API, /verify and tests)
infra           node topology and configs; hosted container
scripts         set-up, probes, proof and break runs, facts, checks
runs            raw JSON from every probe and proof run
docs            FACTS.json, captures
```

Docs: [TASK.md](TASK.md), [PROGRESS.md](PROGRESS.md), [MILESTONE.md](MILESTONE.md), [PROOF.md](PROOF.md),
[EVIDENCE.md](EVIDENCE.md), [FINDINGS.md](FINDINGS.md), [DESIGN.md](DESIGN.md),
[SDK_SURFACE.md](SDK_SURFACE.md), [JUDGE.md](JUDGE.md), [RISK.md](RISK.md).

Disclosures: built by 0xkinno with AI coding tools; testnet only; the people in the story are described
in [EVIDENCE.md](EVIDENCE.md). Licence: MIT.
