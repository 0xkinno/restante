# THESIS

**Send money to a phone that's switched off.**

Get paid while your phone is off, without anyone holding your money.

| | |
|---|---|
| One person | Ifeoma, a nurse in Lagos, sending to her mother outside Nsukka |
| One action | Send |
| One primitive | A Fiber hold invoice whose secret lives on the recipient's phone |
| One sentence | Send money to a phone that's switched off |

**Primary guarantee.** Money sent through Restante reaches the right phone or comes back to the sender.
No one in between, including Restante, can keep it.

**Chain.**

| Link | Restante |
|---|---|
| Theme | A payment product with a path to market |
| Person | A sender whose recipient's phone is often dark: power cuts, flat batteries, no data |
| Painful task | On a payment channel network the payment fails outright when the other phone is off |
| Background loop | The post office waits for the phone, delivers on wake, returns at the clock, with nobody watching |
| Human decision | The sender picks the wait and can recall; the recipient's phone holds the only key |
| Outcome | Money moves on Fiber testnet: delivered to the right phone or returned, never lost |
| Fiber primitive | Hold invoices on one payment hash across two legs; the delivery model Hosted LSP formalises |
| Constraint | A held payment is failed back 161 minutes before its TLC expiry, so the wait is set by the channel |
| Mechanism | Secret on the phone; leg 1 held; leg 2 on the same hash on wake; clock from the measured expiry |
| Proof | Counterfactual, supply-band replay, never wakes, late wake, restart, wrong secret, double wake, unattended |

**Why it is a product, not infrastructure.** It is a consumer app for sending money home, with a fee
charged only on delivery. The post office is how it works, not what it is.

**Why there is no AI.** Code computes the clock; the phone holds the key. Nothing here needs a model.
