# JUDGE

The live app is at https://restante-nu.vercel.app. Everything below runs on Fiber testnet.

## 60 seconds

1. Open [/try](https://restante-nu.vercel.app/try). Mama's phone is off: its Fiber node process is stopped.
2. Press **Send 1 CKB**. The receipt says "Waiting for the phone" with the return time.
3. Press the phone's side button. Watch the lines stream from the node: node answering, channel ready,
   post office sending, phone opened the envelope. The stamp says DELIVERED.

## 3 minutes

4. Switch the phone off with the same button, send another, and press **Recall**. It is returned; no fee.
5. Open [/proof](https://restante-nu.vercel.app/proof) for the counterfactual, the supply-band replay, the
   break runs and the funding transactions on the explorer.
6. Open [/verify](https://restante-nu.vercel.app/verify), pick a delivery. Your browser computes
   `ckb_hash(secret)` and checks it equals the payment hash, and recomputes the return time from the TLC
   expiry the post office recorded.
7. Be the recipient: open [/phone/new](https://restante-nu.vercel.app/phone/new) on your own phone. The
   secrets are made in your browser and stay there. Send to it from [/send](https://restante-nu.vercel.app/send).

## 10 minutes

```bash
git clone https://github.com/0xkinno/restante && cd restante
pnpm install
pnpm test     # no Fiber nodes needed: the clock, the state machine and the verifier on a fake network
pnpm facts    # regenerates docs/FACTS.json from runs/
```

Numbers to check against `docs/FACTS.json`: counterfactual
<!--fact:counterfactual.plainDelivered-->0<!--/fact--> of
<!--fact:counterfactual.sends-->20<!--/fact--> for plain Fiber and
<!--fact:counterfactual.restanteDelivered-->20<!--/fact--> for Restante;
<!--fact:stats.lost-->0<!--/fact--> lost since launch.
