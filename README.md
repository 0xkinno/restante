<div align="center">

# Restante

### Send money to a phone that's switched off.

It waits at a Fiber node like a letter at the post office counter, lands the moment the phone wakes,
and comes back to the sender if it never does.

[**Try it in 60 seconds**](https://restante-nu.vercel.app/try) · [Live app](https://restante-nu.vercel.app) · [Proof](https://restante-nu.vercel.app/proof) · [Verify a delivery](https://restante-nu.vercel.app/verify) · [For judges](#for-judges)

[![CI](https://github.com/0xkinno/restante/actions/workflows/ci.yml/badge.svg)](https://github.com/0xkinno/restante/actions/workflows/ci.yml)
[![Fiber testnet](https://img.shields.io/badge/Fiber-testnet%20%C2%B7%20fnn%20v0.10.1-00655A)](https://www.fiber.world/docs)
[![Hold invoices](https://img.shields.io/badge/hold%20invoices-two%20legs%2C%20one%20hash-0B1B3A)](#under-the-hood)
[![Lost](https://img.shields.io/badge/payments%20lost-0-00655A)](PROOF.md)
[![MIT](https://img.shields.io/badge/licence-MIT-735619)](LICENSE)

<img src="docs/media/banner.jpg" alt="The Restante landing page: an isometric post office of pigeonholes beside the headline 'Send money to a phone that's switched off'" width="100%">

<table>
  <tr>
    <td align="center" width="25%"><b><!--fact:stats.delivered-->111<!--/fact--></b><br><sub>delivered to phones that were off</sub></td>
    <td align="center" width="25%"><b><!--fact:stats.lost-->0<!--/fact--></b><br><sub>payments lost</sub></td>
    <td align="center" width="25%"><b>0 / <!--fact:counterfactual.sends-->20<!--/fact--> vs <!--fact:counterfactual.restanteDelivered-->20<!--/fact--> / <!--fact:counterfactual.sends-->20<!--/fact--></b><br><sub>plain Fiber vs Restante, phone off</sub></td>
    <td align="center" width="25%"><b>6</b><br><sub>measured findings about Fiber</sub></td>
  </tr>
</table>

</div>

---

## 7:40 pm, payday

Ifeoma is a nurse in Lagos. It is payday, and she sends money home for her mother's market stock. Her
mother lives outside Nsukka, and her phone went dark with the grid an hour ago.

On a payment channel network that payment fails, every time. The receiver's node has to be online when
the money arrives, and hers is off. A bank does not help: her mother has no account. Cash means a cousin
on a bus.

Restante is named after **poste restante**, the old post office service for people with no fixed
address: a letter waits at the counter until they walk in, and goes back to the sender if nobody
collects it. Restante does the same with a Fiber payment.

| | Plain Fiber, phone off | Restante, same phone off |
|---|---|---|
| Sends of 1 CKB | <!--fact:counterfactual.sends-->20<!--/fact--> | <!--fact:counterfactual.sends-->20<!--/fact--> |
| Delivered | **<!--fact:counterfactual.plainDelivered-->0<!--/fact-->**, each one `PathFind error: no path found` | **<!--fact:counterfactual.restanteDelivered-->20<!--/fact-->**, all within <!--fact:counterfactual.wakeToAllSettledMs-->5,677<!--/fact--> ms of the phone waking |

That zero is the point. It is the node's own answer to "pay a phone that is off", and it is why this
product exists.

<table>
  <tr>
    <td width="50%"><img src="docs/media/try.jpg" alt="Try: send 1 CKB to a phone whose Fiber node is stopped" width="100%"><br><sub><b>Try.</b> Send to Mama while her phone's Fiber node is really stopped.</sub></td>
    <td width="50%"><img src="docs/media/track.jpg" alt="Track: every state of one delivery with its return clock" width="100%"><br><sub><b>Track.</b> Every state of one delivery, the return clock, the lock and the receipt.</sub></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/media/post-office.jpg" alt="The post office: every waiting payment as a pigeonhole" width="100%"><br><sub><b>Post office.</b> Every payment that reached the counter, live from the node.</sub></td>
    <td width="50%"><img src="docs/media/proof.jpg" alt="Proof: every number with the run that made it" width="100%"><br><sub><b>Proof.</b> Every number with the raw run that produced it.</sub></td>
  </tr>
</table>

## Contents

1. [How it works, in four lines](#how-it-works-in-four-lines)
2. [Try it](#try-it)
3. [Under the hood](#under-the-hood): two legs, one lock, a clock read off the channel
4. [Six things we learned about Fiber](#six-things-we-learned-about-fiber)
5. [Measured](#measured) and [break it yourself](#break-it-yourself)
6. [Four people tried it](#four-people-tried-it)
7. [What is real and what is not](#what-is-real-and-what-is-not)
8. [Business](#business)
9. [For judges](#for-judges)
10. [Run it yourself](#run-it-yourself)

## How it works, in four lines

1. **Her phone keeps the key.** Mama's phone makes a secret and keeps it. Only its hash leaves the phone.
2. **The post office holds it.** Ifeoma pays now. The payment waits at a Fiber node, locked to that hash.
   Nobody there can open it, Restante included.
3. **Her phone wakes, it lands.** When the phone comes back, the post office forwards the payment on the
   same lock. The phone opens it with its secret, and that same secret is what lets the post office
   collect from Ifeoma.
4. **Or it comes back.** If the phone stays dark past the return time, the held payment is cancelled and
   the money is back with Ifeoma in seconds. No fee.

The sender chooses how long it may wait, sees the exact return time on the receipt, and can recall it
until it lands. The fee, 0.5%, is charged only on delivery.

## Try it

| Time | Do this | You will see |
|---|---|---|
| 60 s | Open [/try](https://restante-nu.vercel.app/try) and press **Send 1 CKB** | "Waiting for Mama", with the return time. Her phone's Fiber node is stopped |
| | Press the phone's side button | The node boots, the post office forwards, the envelope opens: **Delivered** |
| 30 s | Switch it off, send again, press **Recall** | Returned to sender, no fee |
| 30 s | Open [/verify](https://restante-nu.vercel.app/verify) and pick a delivery | Your browser recomputes `ckb_hash(secret) == payment_hash` and the clock |
| 1 min | Open [/phone/new](https://restante-nu.vercel.app/phone/new) on your own phone | You are the recipient; the secrets are made in your browser |

## Under the hood

```mermaid
sequenceDiagram
  autonumber
  participant M as Mama's phone
  participant I as Ifeoma's wallet
  participant P as Post office (fnn)
  participant N as Mama's node (fnn)
  M->>M: make secret S and keep it, H = ckb_hash(S)
  M->>P: register receive slot H (hash only)
  Note over M,N: power cut: phone and node go dark
  I->>P: leg 1: pay a hold invoice on H
  P->>P: Received. Read the TLC expiry off the channel. Deferred
  alt the phone wakes before the return time
    M->>P: back online
    P->>N: leg 2: hold invoice on the same H, send_payment
    M->>N: settle with S
    N-->>P: Success, preimage S
    P->>P: settle leg 1 with S
    P-->>I: Success, and S is the receipt
  else the return time passes
    P->>P: cancel leg 1
    P-->>I: money back in seconds, no fee
  end
```

**One lock, two legs.** Leg 1 (sender to post office) and leg 2 (post office to phone) are hold invoices
on the same payment hash. The post office can only collect leg 1 with the secret, and it only gets the
secret when the phone opens leg 2. Custody never changes hands.

**A clock read off the channel, not the invoice.** A held Fiber payment cannot wait forever: the receiving
node gives it back about 161 minutes before its TLC expiry, and leg 2 needs its own time to settle. So the
post office reads the real expiry from `list_channels` the moment leg 1 arrives and works backwards:

```
last_dispatch_at  = leg1_tlc_expiry - 161 min (fail-back) - 79 min (leg 2) - 15 min (safety)
return_at         = min(the sender's chosen wait, last_dispatch_at)
```

It returns the payment at `return_at` and refuses to start leg 2 after `last_dispatch_at`.
Code: [`packages/post/src/clock.ts`](packages/post/src/clock.ts), with unit tests.

```mermaid
stateDiagram-v2
  direction LR
  [*] --> Addressed: phone registers a hash
  Addressed --> Deferred: leg 1 held at the post office
  Deferred --> Dispatching: phone wakes before the last dispatch time
  Dispatching --> InFlight: leg 2 sent on the same hash
  InFlight --> SettlingUpstream: phone settles with its secret
  SettlingUpstream --> Succeeded: leg 1 settled with the same secret
  Deferred --> Failed: return time, or recall
  Succeeded --> [*]
  Failed --> [*]
```

**A clerk that cannot lose a payment.** Each delivery moves through `Addressed`, `Deferred`,
`Dispatching`, `InFlight`, `SettlingUpstream` and ends `Succeeded` or `Failed`; the names follow the
delivery states in Fiber's Hosted LSP design ([`docs/lsp.md`](https://github.com/nervosnetwork/fiber/blob/v0.11.0-rc2/docs/lsp.md)).
Every intent is written to SQLite before the call it causes, each transition is idempotent behind a lock
per payment hash, and on restart every open record is reconciled with the nodes before anything new is
done. Code: [`packages/post/src/relay.ts`](packages/post/src/relay.ts).

| Fiber RPC | Used for | Where |
|---|---|---|
| `new_invoice` with `payment_hash` (hold invoice) | Leg 1 at the post office, leg 2 at the phone, one hash | [`rpc.ts:112`](packages/fiber/src/rpc.ts#L112) |
| `send_payment` with explicit expiries | Both legs | [`rpc.ts:138`](packages/fiber/src/rpc.ts#L138) |
| `settle_invoice`, `cancel_invoice` | Delivery and return | [`rpc.ts:132`](packages/fiber/src/rpc.ts#L132), [`:135`](packages/fiber/src/rpc.ts#L135) |
| `get_invoice`, `get_payment` | Held or not; the secret arriving | [`rpc.ts:131`](packages/fiber/src/rpc.ts#L131), [`:146`](packages/fiber/src/rpc.ts#L146) |
| `list_channels` | The real TLC expiry for the clock | [`rpc.ts:103`](packages/fiber/src/rpc.ts#L103) |

Every call site: [SDK_SURFACE.md](SDK_SURFACE.md). Seven fnn v0.10.1 nodes on testnet, every channel
funding transaction on the explorer: [`infra/fnn/channels.json`](infra/fnn/channels.json). Restante runs
the delivery model Hosted LSP formalises on fnn v0.10.1 today, and is built to move onto Hosted LSP when it
leaves release candidate.

## Six things we learned about Fiber

The probe questions were written and committed before any probe ran. Full answers with raw runs:
[FINDINGS.md](FINDINGS.md).

1. **The real hold window is 4 hours longer than the one you asked for.** On a one-hop payment the
   channel's own `tlc_expiry_delta` is added: we measured the TLC expiring
   <!--fact:probes.measuredExpiryMinusRequestedMs-->14,400,011<!--/fact--> ms after
   `now + final_tlc_expiry_delta`. A wallet that trusts the invoice is wrong by four hours.
2. **A one-hop payment needs `tlc_expiry_limit` of at least `final_tlc_expiry_delta + 4 h`**, or route
   finding fails.
3. **"no path found" means two different things.** It is the error for a stopped phone and for a too
   tight expiry limit, so the post office never treats one failed attempt as final.
4. **Retried sends need a stale-session guard**, because `get_payment` keeps a failed session after a retry
   starts a new one.
5. **One slow delivery must not hold up the others.** Our first replay returned three payments that should
   have landed; the clerk now steps each delivery on its own.
6. **Miss the fail-back point and the sender's channel closes on chain.** When our host slept through a
   held payment's fail-back point, the paying node force-closed the whole channel within 67 s of
   restarting. The post office must release early, which the clock does, and must stay up.

## Measured

Every number in this file is generated into [`docs/FACTS.json`](docs/FACTS.json) from the delivery
record and [`runs/`](runs/) by `pnpm facts`, and CI fails if they disagree.

| Since launch | |
|---|---|
| Deliveries | <!--fact:stats.deliveries-->156<!--/fact--> |
| Delivered to a phone that was off when it was sent | <!--fact:stats.delivered-->111<!--/fact--> |
| Returned to the sender | <!--fact:stats.returned-->40<!--/fact--> |
| Lost | <!--fact:stats.lost-->0<!--/fact--> |
| Delivered after its return time | <!--fact:stats.deliveredLate-->0<!--/fact--> |
| Leg 2 sent to delivered, p50 / p95 | <!--fact:stats.wakeToLandedMs.p50-->1,491<!--/fact--> ms / <!--fact:stats.wakeToLandedMs.p95-->2,055<!--/fact--> ms |
| Power button to delivered, end to end | <!--fact:probes.wakeToLandedMs-->5,332<!--/fact--> ms |

**Supply-band replay.** The phone follows a power schedule built from NERC supply bands: 8 hours a day,
then a day with none, as on a grid collapse day. Time is compressed, one hour played as one minute.
<!--fact:replay.sends-->42<!--/fact--> sends: <!--fact:replay.delivered-->29<!--/fact--> delivered,
<!--fact:replay.returned-->13<!--/fact--> returned, <!--fact:replay.lost-->0<!--/fact--> lost,
<!--fact:replay.late-->0<!--/fact--> late, <!--fact:replay.matchesModel-->38<!--/fact--> matching what the
schedule predicts. Every run, including the ones that found problems: [PROOF.md](PROOF.md).

## Break it yourself

| Run | What happens |
|---|---|
| Wrong secret | Refused by the API and by the phone's own node |
| Double wake | Two wakes at once and a third mid-flight: delivered once |
| Never wakes | Returned at its return time; nothing left the sender |
| Late wake | The phone wakes after the return time; nothing is sent to it |
| Post office restart | Node and API killed with 5 payments held; all 5 delivered |
| Unattended return | Left alone for an hour; every payment back on its own clock |
| Unattended delivery | A timer wakes the phone at a random time; it lands with nobody watching |

`pnpm tsx scripts/proof/breaks.ts <run>`; results in `runs/break-*.json` and on
[/proof](https://restante-nu.vercel.app/proof). The API also has a fault switch (`RESTANTE_FAULT`) for late
dispatch, wrong secrets, slow wakes and a killed process. Our own red-team rounds:
[REDTEAM_LOG.md](REDTEAM_LOG.md).

## Four people tried it

On 18 December four people outside the team used the live app on their own devices (Chrome and Edge on
Windows, Safari on a Mac, Chrome on Android). Each one came in expecting an ordinary transfer app and left
describing the same thing back to us:

> "delivered when the recipient's phone wakes, or returned automatically if the waiting period expires"
> (tester 4, Android)

All four said they or their family would use it, all four for the same reason: relatives whose phones go
off with the power. Nobody hit a control that did nothing. Each asked for one change, and each change
shipped the same day:

| They asked for | Now |
|---|---|
| The return deadline before confirming | "It comes back to you by Sat 17:26" sits above the Send button |
| Why the keys are made on the recipient's phone | `/phone/new` explains it in three steps before making them |
| A sign the phone is ready | "Set up. This phone is ready to receive." |
| Live versus recorded, at a glance | "Live · 0 waiting · updated 3 s ago" on the post office |

Full answers: [EVIDENCE.md](EVIDENCE.md#user-validation).

## What is real and what is not

| Part | Status |
|---|---|
| Fiber nodes, channels and payments | **Real.** fnn v0.10.1 on testnet; funding transactions on the explorer |
| "Phone off" | **Real.** The phone's Fiber node process is stopped; plain Fiber cannot pay it |
| The phone's secret | **Real.** Made in the recipient's browser and kept there; only the hash is sent |
| The phone's node | **Hosted.** It runs beside the post office; the phone hands it the key at delivery |
| Sender wallets | **Demo.** Funded from the testnet faucet. The API also issues leg 1 as a hold invoice any Fiber node can pay (`from: "external"`), once that node has a route to the post office |
| Replay timing | **Compressed**, one hour as one minute, labelled wherever it appears |
| Cash in and out, mainnet | **Not built.** Needs a licensed partner; testnet only |

## Business

- **Fee only on delivery**, 0.5%. A returned payment costs the sender nothing, so a dark phone is never
  the sender's loss.
- **Post offices run by agents.** POS agents and phone charging kiosks already serve offline villages;
  they run post office nodes and earn the fee.
- **Nigeria first**: diaspora and city to village senders, where sending $200 costs close to 9%
  ([World Bank](https://remittanceprices.worldbank.org/sites/default/files/rpw_main_report_and_annex_q125_1_0.pdf)).
  Then agent networks in Indonesia's remote regions, then any Fiber wallet whose users go offline.
- **Roadmap**: Hosted LSP when it leaves release candidate; a phone wallet with the node inside; RUSD
  deliveries; an SMS when money is waiting.

Market, sources and model: [/business](https://restante-nu.vercel.app/business).

## For judges

| Criterion | Where to look |
|---|---|
| Functional completeness | [/try](https://restante-nu.vercel.app/try): send, hold, wake, deliver, recall and return on testnet |
| User flow and experience | One action, streamed progress, a receipt with the return time; guided tour on /try; [four outside testers](#four-people-tried-it) and the changes they asked for |
| Relevance to Fiber and CKB | Hold invoices on one hash across two legs; the clock from `list_channels`; [SDK_SURFACE.md](SDK_SURFACE.md) |
| Technical soundness | Intent-first state machine, restart reconciliation, break runs, [FINDINGS.md](FINDINGS.md) |
| User friendliness | Plain words; no Fiber terms on consumer screens; checked at 7 sizes in both themes |
| Market viability | Sourced market table; fee only on delivery; [/business](https://restante-nu.vercel.app/business) |
| Documentation quality | This file, [PROOF.md](PROOF.md), [JUDGE.md](JUDGE.md), [DISCOVERY.md](DISCOVERY.md) |
| Practical usefulness | Money reaches a phone that is off, or comes back; nobody can keep it |
| Potential for further development | Hosted LSP, a phone wallet with the node inside, stablecoins, agent post offices |

A five minute route through the build: [JUDGE.md](JUDGE.md).

## Run it yourself

```bash
git clone https://github.com/0xkinno/restante && cd restante
pnpm install
pnpm test     # clock, state machine and verifier on an in-memory network: no nodes needed
pnpm check    # copy rules, facts against FACTS.json, names
```

The full stack on testnet (Node 22.13 or later):

```bash
pnpm tsx scripts/keys.ts          # node keys and their password, kept outside git
pnpm tsx scripts/faucet.ts        # testnet CKB for every node
pnpm tsx scripts/nodes.ts start   # seven fnn nodes, RPC on 127.0.0.1 only
pnpm tsx scripts/split-cells.ts && pnpm tsx scripts/channels.ts
pnpm post                         # the post office API on 127.0.0.1:8790
pnpm web                          # the web app on localhost:3000
```

```
apps/web        the web app (Next.js 15)
apps/post       the post office API and node supervisor
packages/fiber  Fiber RPC client, ckb_hash, TLC reader
packages/post   return clock, delivery state machine, verifier (shared by the API, /verify and tests)
infra           node topology and configs; the hosted container
scripts         set-up, probes, proof and break runs, facts and checks
runs            raw JSON from every probe and proof run
```

More: [DESIGN.md](DESIGN.md) · [THESIS.md](THESIS.md) · [RISK.md](RISK.md) · [MILESTONE.md](MILESTONE.md) ·
[EVIDENCE.md](EVIDENCE.md) · [PROGRESS.md](PROGRESS.md)

Built by 0xkinno with AI coding tools, on Fiber testnet. Licence: MIT.
