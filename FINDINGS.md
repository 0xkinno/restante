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
| P3 | see below | Recorded in `runs/probe-p3-*.json` when the run ends |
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

_Added when `runs/probe-p3-*.json` is written._
