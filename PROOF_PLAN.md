# PROOF_PLAN

The plan the proof runs follow. Each run writes raw JSON to `runs/`, and `pnpm facts` folds the summary
into `docs/FACTS.json`.

| Run | Script | Pass condition |
|---|---|---|
| Counterfactual | `scripts/proof/counterfactual.ts` (phone `guest3`, 20 sends of 1 CKB) | Plain `send_payment` to the off phone delivers 0; Restante delivers 20 after the phone is switched on |
| Supply-band replay | `scripts/proof/replay.ts` (phone `guest1`, 42 sends, 1 hour plays as 1 minute) | Every send ends delivered or returned; 0 lost; 0 returned early; 0 returned late (over 60 s); results match the schedule's prediction |
| Wrong secret | `scripts/proof/breaks.ts wrong-secret` | Refused by the API and by the phone's node; the right secret then delivers |
| Double wake | `breaks.ts double-wake` | One leg 2 payment; delivered once |
| Never wakes | `breaks.ts never-wakes` | Returned within 60 s after the return time; sender's payment `Failed` |
| Late wake | `breaks.ts late-wake` | Phone wakes after the return time; no leg 2 invoice is ever made |
| Post office restart | `breaks.ts post-restart` | Node and API killed with 5 held; all 5 still held after restart and all 5 delivered |
| Unattended return | `breaks.ts unattended` (phone `mama`, 60 min) | 3 payments return on their own clocks with no action |
| Unattended delivery | `breaks.ts unattended-land` (phone `guest3`) | A timer wakes the phone 20 to 60 min later; it lands with nobody watching |
| Fail-back (P3) | `scripts/probe/p3-failback.ts` | The post office node gives a held payment back by itself near `expiry - 161 min` |

Schedule of the replay (compressed hours): supply 06 to 10 and 18 to 22 on day 1 (8 hours, NERC Band D),
no supply on day 2 (a grid collapse day), 07 to 15 on day 3, 06 to 10 on day 4. Waits alternate 12 and
24 compressed hours. Senders alternate between `ifeoma` and `sender2`.
