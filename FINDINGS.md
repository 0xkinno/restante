# FINDINGS

Questions are written and committed before any probe runs. Answers are added below each question only from
measured runs in `runs/`, with the file that holds the raw output.

Setup: fnn v0.10.1 (d9b6bbd), Fiber testnet (Pudge), seven nodes on one host: `post` (the post office),
`ifeoma` and `sender2` (senders), `mama` and `guest1..3` (phones). Channels: senders fund 3,000 CKB to `post`;
`post` funds 3,000 CKB to `mama` and 1,500 CKB to each guest phone.

## Pre-registered questions (committed before running)

| # | Question | Prediction |
|---|---|---|
| P1 | Does `send_payment` to a node whose process is stopped fail, with what exact error, after how long? | Fails within seconds with a routing or peer error; nothing is held |
| P2 | For leg 1 with `final_expiry_delta = X`, what TLC expiry does `list_channels` show at the post office, versus `now + X`? | Within a minute of `now + X` (the final hop uses the payer's `final_tlc_expiry_delta`) |
| P3 | Does the post office fail leg 1 back by itself at about `expiry - 161 min`? (short case, X = 2 h 45 min) | Yes, near `expiry - 160 min - 60 s` |
| P4 | Can two different nodes (post office, phone) hold invoices on the same payment hash? | Yes: invoices are per node |
| P5 | After the phone settles leg 2, does the post office's `get_payment` return the secret, and can it settle leg 1 within 1 s? | Yes, under 1 s |
| P6 | Restart the post office while leg 1 is held: still `Received` after restart? | Yes; channels ready again in about 5 s |
| P7 | Time from "phone node process started" to "channel ready" to "leg 2 Received" | A few seconds to channel ready; under 2 s more to leg 2 Received |
| P8 | (stretch) Hosted LSP v0.11.0-rc2 buffered delivery on devnet | Not attempted unless time allows |

## Answers

Raw output: `runs/probe-2026-12-18T05-15-53-193Z.json` (P1, P2, P4 to P7), `runs/probe-p3-*.json` (P3),
`runs/counterfactual-*.json` (P1 repeated 20 times). Phone node for the probes: `guest2`.

| # | Prediction held? | Measured |
|---|---|---|
| P1 | Yes | `send_payment` to an invoice of a stopped node is refused or fails in 517 ms with `Build payment route error: Failed to build route, PathFind error: no path found`. Nothing is held anywhere. Repeated 20 times in the counterfactual: 20 of 20 failed with the same error (1 as a Failed payment, 19 refused at `send_payment`) |
| P2 | **No** | The TLC expiry at the post office is `now + final_tlc_expiry_delta + 14,400,011 ms`: exactly 4 hours more than requested. On a one-hop payment the payer adds the channel's own `tlc_expiry_delta` (4 h) on top of the final delta. So the real hold window is longer than the invoice suggests, and only the channel tells you by how much |
| P3 | Not as predicted, and more severe | The run was cut by an outage: every node was stopped from 07:21 to 10:01 UTC, across the predicted fail-back point (09:20). On restart the **paying** node force-closed the whole channel on chain within 67 s, "due to expired offered tlc", 1 h 59 min before the TLC's absolute expiry. See F6 |
| P4 | Yes | The post office and the phone each held an invoice on the same payment hash; both showed `Received` for their own leg |
| P5 | Yes | After the phone settled leg 2, `get_payment` at the post office returned the secret, and leg 1 was settled 267 ms later |
| P6 | Yes | Post office node killed and restarted with 3 payments held: RPC answered again in 4.9 s, all 3 were still `Received`, all 3 were then delivered |
| P7 | Yes | Power button to leg 2 sent: 4.8 s. Power button to delivered: 5.3 s. Across all recorded deliveries the p50 and p95 from wake to landed are in `docs/FACTS.json` (`stats.wakeToLandedMs`) |
| P8 | Not attempted | Stretch only; nothing is claimed |

## Other findings (not pre-registered, found while building)

**F1. A one-hop payment needs `tlc_expiry_limit >= final_tlc_expiry_delta + 4 h`.** Leg 2 is a one-hop
payment from the post office to the phone with `final_tlc_expiry_delta = 4 h`. With `tlc_expiry_limit = 4.5 h`
route finding failed with `PathFind error: no path found`, which reads like an offline phone but is not.
With 8 h and with the default (14 days) it routed. The limit must cover the final delta plus the channel's
`tlc_expiry_delta` (4 h on testnet). `packages/post/src/relay.ts` now passes
`LEG2_DELTA + HOP_DELTA + 30 min`.

**F2. "no path found" means two different things.** It is the error for a stopped phone (P1) and for a
too-tight expiry limit (F1). The post office therefore never treats one failed leg-2 attempt as final: it
goes back to waiting, records a single note, and retries until the return time.

**F3. Retried sends need a stale-session guard.** `get_payment` keeps a failed payment session after a
retry starts a new one. The relay ignores a failed session whose `last_updated_at` is older than the
current dispatch, so an old failure cannot return a payment that is now on its way.

**F4. Node processes die with the shell that started them on Windows.** Starting `fnn` detached fixes it;
the hosted build runs on Linux where the API supervises the processes directly.

**F5. One slow delivery must not hold up the others.** The first supply-band replay
(`runs/replay-2026-12-18T06-49-19-688Z.json`) delivered 29 and returned 13 of 42 sends with 0 lost and
0 late, but 3 sends made while the phone had power for 2 to 6 real minutes were never dispatched and went
back at their clock. The clerk's loop stepped every open delivery one after another, so a single slow
Fiber call (a leg 2 waiting on a phone that has just gone dark can take up to 120 s) held up the rest.
The loop now steps each delivery independently, with the per-hash lock still keeping each one serial
(`apps/post/src/server.ts`, `tick`). The replay was then run again.

## P3 (fail-back) detail

`runs/probe-p3-2026-12-18T10-03-54-000Z.json`. A 1 CKB payment from `ifeoma` was held at the post office at
05:16:46 UTC with its TLC expiring at 12:01:46 UTC; the post office was predicted to fail it back by itself at
09:20:46. The host machine slept at 07:21 and every node stopped until 10:01:55, so neither side was running
at the predicted moment.

What fnn did on restart:

| Time (UTC) | Node | Log |
|---|---|---|
| 10:01:55 | both | started |
| 10:03:02.550 | ifeoma (payer) | `Force closing channel 0x91de43e7... due to expired offered tlc` |
| 10:03:02.611 | post | `Removing expired tlc 7 for channel 0x91de43e7...` |
| 10:03:54.890 | ifeoma | closing transaction `0xa45c346f...c072` confirmed |

**F6. Miss the fail-back point and the sender's channel closes.** The payer does not wait for the absolute
expiry: once its own threshold for an offered TLC has passed, it force-closes the channel on chain. The money
is safe (it went back to the sender's on-chain address) but the channel is gone and every later send from
that sender fails until a new channel is opened (`runs/channels-before-f6.json` against
`infra/fnn/channels.json`). Two consequences for Restante:

1. The return clock is right to release well before fail-back (15 min of safety before the last dispatch
   point, which is itself 79 min before fail-back). It never let a payment reach fail-back while running:
   0 of the post office's returns went past their return time.
2. The clock only works while the post office runs. An always-on host for the post office is a correctness
   requirement, which is exactly the delivery model Hosted LSP formalises. The interim host for this build was
   a laptop; it slept once, and this is the cost we measured.

## Why the phone node is hosted, not in the browser

The build plan listed a Fiber node compiled to WebAssembly in the recipient's tab as a SHOULD. It is not
built, for three measured reasons:

1. **Every browser node needs its own channel from the post office.** On testnet that is an on-chain
   funding transaction per visitor, with the channel reserve locked, and one to two minutes of
   confirmations before the first payment can land. A judge would wait on chain before seeing anything.
2. **What the phone must own is the secret, and it does.** The secret is made in the recipient's browser
   with `crypto.getRandomValues`, kept in IndexedDB, and only its hash is sent. The hosted node is given
   the secret only at the moment of delivery, which is disclosed on every page that shows a phone.
3. **"Phone off" is already real.** The phone's node is a separate fnn process that is truly stopped and
   started; the counterfactual shows plain Fiber cannot pay it while it is off.

The path to a node on the phone is the roadmap item "a phone wallet with the node inside", alongside
moving the post office onto Hosted LSP.
