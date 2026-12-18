# SUBMISSION_CKBOOST

Draft answers for the CKBoost quests, field by field, in the order the form shows them (read from the
live campaign page on 18 Dec 2026). The form says: "Do not submit unedited AI generated content." Read
each answer and rewrite it in your own words before pasting. Kinnoski submits; nothing here is submitted
automatically. Links: live app `https://restante-nu.vercel.app` (deployed), repository
`https://github.com/0xkinno/restante`, film `FILM_URL` (add when published).

## Quest 2: Share your project details (15 fields)

### 1. Team update
N/A. Single-person team: 0xkinno (product, design, Fiber engineering, testing, documentation).

### 2. Team name
Restante

### 3. Project overview
Restante lets you send money to a phone that is switched off. The payment waits, locked, at a Fiber node
(the post office), lands the moment the recipient's phone comes back, and returns to the sender if it
does not come back in time. It is for people sending money home to family whose phones are often dark
because of power cuts, flat batteries or no data. Users can send, see the exact return time on the
receipt, recall before delivery, and receive on their own phone with a key that never leaves it.

### 4. Problem or pain point
On a payment channel network the receiver must be online when the payment arrives. If the phone is off,
the payment fails. In Nigeria the grid collapsed or was disturbed 12 times in 2024 (The Guardian
Nigeria), the lowest tariff band is promised only 4 hours of supply a day and Band D 8 hours (NERC), and
firms reported 32.8 outages in a typical month (World Bank Enterprise Surveys, 2014). Only 25% of people
in Sub-Saharan Africa use mobile internet (GSMA 2025). Today people wait and retry, send to a relative's
phone instead, or send cash with someone who travels. Sending $200 to Sub-Saharan Africa costs close to
9% on average (World Bank Remittance Prices Worldwide, Q1 2025).

### 5. Value proposition
Your money reaches the right phone even if it is switched off when you send, or it comes back to you.
Nobody in between can keep it.

### 6. Target audience
People in cities and abroad sending regular small amounts to family in places with unreliable power,
starting with Nigeria: nurses, traders, drivers and students sending home to parents. Second, agent
networks (POS agents, phone-charging kiosks) that could run post offices and earn the fee. Not for:
large business payments, people who need cash out today (not built), or recipients who are always online.

### 7. Market research and size
Sources: the table in the README (Guardian Nigeria, NERC, World Bank Enterprise Surveys, GSMA, World Bank
Remittance Prices Worldwide). Remittances into Nigeria were $19.5bn in 2023 (World Bank, as reported by
ThisDay, 1 Jul 2024).
- TAM: inbound remittances to Nigeria, about $19.5bn a year (2023).
- SAM (assumption, to be validated): the share sent to recipients who are regularly offline because of
  power or data. Assumption: 20% of value, about $3.9bn.
- SOM (assumption): 0.5% of SAM in the first years through agent post offices, about $20m a year in
  volume; at a 0.5% fee, about $100k a year in fees.
These are assumptions, stated as such; the user interviews in EVIDENCE.md are the first validation.

### 8. Competition and differentiation
Today: bank transfers (needs an account), mobile money (needs the right network and agent), cash carried
by someone, or a payment that fails and is retried. On Fiber, payments need the receiver online. Restante
is different because the payment waits safely while the phone is off, with a return time computed from
the real channel, and the recipient's phone holds the only key. Now is the time because Fiber's own newest
release (Hosted LSP, release candidate) is built around this delivery model. Hard to copy: the return
clock and the delivery record are subtle (we measured that the real hold window is 4 hours longer than
the invoice suggests), and post offices placed near offline users with liquidity are a network effect.

### 9. Product-market fit
Assumption: people who send money home every month will reuse a channel that never loses a payment and
never charges for a failed one. Signals we will watch: repeat sends per sender per month, share of
deliveries that land rather than return, time from wake to landed, and whether recipients keep the phone
page installed. Incentives are not used.

### 10. Validation and traction
Testnet: <!-- from docs/FACTS.json --> deliveries, returns and 0 lost since launch (see /proof). Real
users: list the people who tried /try and /phone/new on their phones and their answers from EVIDENCE.md.

### 11. User experience, onboarding and go-to-market
The recipient opens one link on their phone; it makes its keys in the browser. The sender picks an amount
and how long to wait, and sends. Every step streams plain progress ("Waking Mama's phone", "Channel
ready", "Delivered"). Go to market: (1) diaspora and city-to-village senders in Nigeria through
communities and referrals; (2) agent networks in Indonesia's remote regions; (3) Fiber wallets as a
receive-while-offline partner.

### 12. Revenue model and sustainability
0.5% of the amount, charged only when the money lands; a return costs nothing. The fee is the margin
between leg 1 (amount plus fee) and leg 2 (amount). Costs: running post office nodes and the liquidity
they hold; on direct channels there is no routing fee. No token incentives. Later, agent-run post offices
share the fee.

### 13. Fiber use and system design
The recipient's phone makes a secret and sends only its hash. The sender pays a Fiber hold invoice on that
hash at the post office (leg 1). The post office reads the real TLC expiry from `list_channels` and
computes the return time. When the phone's node comes back, the post office creates a hold invoice on the
same hash at the phone (leg 2) and pays it. The phone settles leg 2 with its secret; the post office
learns the secret from `get_payment` and settles leg 1. If the return time passes, `cancel_invoice` sends
the money back. States mirror Hosted LSP: Deferred, Dispatching, InFlight, SettlingUpstream, Succeeded,
Failed. Diagrams: README "How it works".

### 14. Technical implementation and roadmap
Stack: TypeScript, Next.js 15 on Vercel, Node post office API with SQLite, seven fnn v0.10.1 nodes on
Fiber testnet, `@ckb-ccc/core` for `ckb_hash`. Works: send, hold, wake, deliver, recall, return,
verification in the browser, restart recovery, 20 unit tests, proof and break runs. Mocked or incomplete:
recipient nodes are hosted (the phone hands its secret to its node at delivery); demo sender wallets;
no cash in or out; testnet only. Next: Hosted LSP when it leaves release candidate, a phone wallet with
the node inside the app, stablecoin deliveries, agent post offices.

### 15. Security, regulation and key risks
Security: the post office cannot take the money (it needs the recipient's secret); node RPC is private;
rate limits and a daily cap on the demo. Risk to the post office: it fronts leg 2, so it refuses to send
after the last safe moment. Regulation: money transmission licensing in Nigeria (CBN) and Indonesia (Bank
Indonesia, OJK) applies past a pilot; cash in and out needs a licensed partner; legal advice before
mainnet. Full table: RISK.md.

## Quest 3: Project submission (4 fields)

### 1. Project pitch
Restante lets you send money to a phone that is switched off. The payment waits at a Fiber node, lands
the moment the phone comes back, and returns to you if it never does. It is for people sending money
home to family whose phones go dark with the grid.

### 2. Demo video
Film: https://youtu.be/D7X_CQMNHpQ The film walks one journey: send to an off phone, the receipt with the return time, the phone
switched on, delivered; then a return and a refused wrong secret. Mocked parts are called out: hosted
recipient nodes, demo sender wallets, compressed time in the replay.

### 3. Hosted demo and testing instructions
https://restante-nu.vercel.app/try. Press Send 1 CKB while Mama's phone is off, then press the phone's side
button. To see a return, switch the phone off, send, press Recall. To be the recipient on your own phone,
open /phone/new. To check a delivery, open /verify. Everything is on Fiber testnet.

### 4. What works now and what comes next
Works: sending to an off phone, waiting, delivery on wake, recall, automatic return at the clock,
verification, restart recovery, all on Fiber testnet. Mocked or incomplete: hosted recipient nodes, demo
sender wallets, no cash in or out, testnet only. Next: Hosted LSP, a phone wallet with the node inside,
stablecoins, agent post offices, and more user testing. Findings since Quest 2: add anything learned from
testers.

## AI allowance claim
Up to $20, with the receipt (Section 16 of the build notes).
