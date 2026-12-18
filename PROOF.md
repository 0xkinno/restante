# PROOF

Every number below is generated into `docs/FACTS.json` by `pnpm facts` from the delivery record and the
raw runs in `runs/`, and CI fails if this file disagrees with it. Network: Fiber testnet, fnn v0.10.1.

## Counterfactual (`runs/counterfactual-*.json`)

The same phone, switched off, receives <!--fact:counterfactual.sends-->20<!--/fact--> sends of 1 CKB two ways.

| Way | Delivered | What happened |
|---|---|---|
| Plain Fiber `send_payment` to the phone's own invoice | <!--fact:counterfactual.plainDelivered-->0<!--/fact--> | `PathFind error: no path found`, every time |
| Restante | <!--fact:counterfactual.restanteDelivered-->20<!--/fact--> | Held at the post office; all delivered within <!--fact:counterfactual.wakeToAllSettledMs-->5,677<!--/fact--> ms of the phone being switched on |

## Supply-band replay (`runs/replay-*.json`)

The phone follows a supply schedule built from NERC service bands: 8 hours a day (Band D), then a day
with no supply, then 8 hours, then 4. **Compressed time: one hour plays as one minute.** Waits alternate
12 and 24 compressed hours; senders alternate.

| Sends | Delivered | Returned | Lost | Returned early | Returned late | Matched the schedule |
|---|---|---|---|---|---|---|
| <!--fact:replay.sends-->42<!--/fact--> | <!--fact:replay.delivered-->0<!--/fact--> | <!--fact:replay.returned-->0<!--/fact--> | <!--fact:replay.lost-->0<!--/fact--> | <!--fact:replay.early-->0<!--/fact--> | <!--fact:replay.late-->0<!--/fact--> | <!--fact:replay.matchesModel-->0<!--/fact--> |

One send, `d_10b26f0c6a54`, was recalled during the run by our own red-team test (REDTEAM_LOG.md, round 1),
which found that any visitor could recall any waiting payment. That hole is fixed; the send counts here as
returned early, because it was.

"Late" means returned more than 60 s after its return time. "Matched the schedule" counts sends whose
outcome is what the supply schedule predicts: delivered if the phone had power at any moment before the
return time, returned otherwise.

## Break runs (`runs/break-*.json`)

| Run | Result |
|---|---|
| Wrong secret | <!--fact:breaks.wrong-secret.result-->Wrong secret refused by the API and by the phone's node; payment stayed in flight; the right secret then delivered it (Succeeded).<!--/fact--> |
| Double wake | <!--fact:breaks.double-wake.result-->Two simultaneous wakes and a third mid-flight: one leg 2 payment, delivered once (Succeeded).<!--/fact--> |
| Never wakes | <!--fact:breaks.never-wakes.result-->Phone stayed off: returned 1.1 s after its return time; the sender's payment shows Failed, so nothing left the sender.<!--/fact--> |
| Late wake | <!--fact:breaks.late-wake.result-->Phone woke after the return time: nothing was sent to it (phone invoice: never created); the money was already back with the sender.<!--/fact--> |
| Post office restart | <!--fact:breaks.post-restart.result-->-<!--/fact--> |
| Unattended return | <!--fact:breaks.unattended.result-->Sent with the phone off; a timer woke it 37 minutes later with nobody watching; landed 4.7 s after the wake.<!--/fact--> |
| Unattended delivery | <!--fact:breaks.unattended-land.result-->Sent with the phone off; a timer woke it 37 minutes later with nobody watching; landed 4.7 s after the wake.<!--/fact--> |

## Probes (`runs/probe-*.json`)

| # | Measured |
|---|---|
| P1 | A plain send to a stopped node fails in <!--fact:probes.plainSendToOffPhone.ms-->517<!--/fact--> ms |
| P2 | The held TLC expires <!--fact:probes.measuredExpiryMinusRequestedMs-->14,400,011<!--/fact--> ms after `now + final_tlc_expiry_delta` |
| P5 | Leg 1 settled <!--fact:probes.leg1SettleMs-->267<!--/fact--> ms after the phone settled leg 2 |
| P6 | Post office back in <!--fact:probes.postRestart.restartToRpcMs-->4,909<!--/fact--> ms after a kill, every held payment kept |
| P7 | Power button to delivered: <!--fact:probes.wakeToLandedMs-->5,332<!--/fact--> ms |

## Since launch (`/stats`)

<!--fact:stats.deliveries-->75<!--/fact--> deliveries, <!--fact:stats.delivered-->53<!--/fact--> delivered,
<!--fact:stats.returned-->17<!--/fact--> returned, <!--fact:stats.lost-->0<!--/fact--> lost,
<!--fact:stats.deliveredLate-->0<!--/fact--> delivered after their return time.
