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

_Filled in from `runs/probe-*.json` after the runs._
