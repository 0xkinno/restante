# Film plan (3:30 to 4:00)

Source footage is the real app on Fiber testnet, recorded frame by frame with Playwright from the
production build, plus terminal footage of the nodes. Voice: Kinnoski's own voice if available, else a
synthetic voice, disclosed in the description. No music under speech. Compressed time is labelled on
screen wherever the replay appears.

| Time | Beat | On screen | Voice (draft) |
|---|---|---|---|
| 0:00 to 0:20 | Hook | Black phone screen, red power glyph. Caption: 7:40 pm, Lagos | "7:40 pm in Lagos, and it is payday. Ifeoma sends money home. Her mother's phone went dark with the grid an hour ago." |
| 0:20 to 0:30 | Title | Landing hero: "Send money to a phone that's switched off." | "Restante. Send money to a phone that's switched off." |
| 0:30 to 0:55 | Send | /try: amount 1 CKB, wait 1 day, Send. Receipt: Waiting for Mama, returns at a time | "She picks how long it should wait, and sends. The payment is held at the post office, locked to a key only her mother's phone has. The receipt shows exactly when it comes back if the phone stays off." |
| 0:55 to 1:20 | The phone is really off | Split: phone screen off, and a terminal showing the phone's fnn process is not running; a plain send failing with "no path found" | "Her phone's Fiber node is really stopped. A normal Fiber payment to it fails right here." |
| 1:20 to 1:50 | Wake and land | Press the side button. Boot lines stream: node answering, channel ready, post office sending, phone opened the envelope. Stamp: DELIVERED | "When the power comes back, so does the phone. The post office sends the payment on, on the same lock. The phone opens it with its key, and that same key is what lets the post office collect. Five seconds." |
| 1:50 to 2:10 | Never wakes | /track of a never-wakes run: RETURNED TO SENDER, 1.1 s after its return time | "If the phone never comes back, nobody has to do anything. At the return time the money is back with her. No fee." |
| 2:10 to 2:30 | Recall and wrong key | Recall on a waiting payment; then the wrong-secret break run: refused by the API and by the node | "She can call it back any time before it lands. And a wrong key opens nothing." |
| 2:30 to 3:15 | Fiber proof | `list_channels` showing the held TLC and its expiry; the clock formula on /; counterfactual 0 of 20 against 20 of 20; replay numbers (labelled compressed); explorer links for the channels; /verify recomputing the hash in the browser | "Under the hood: Fiber hold invoices on one payment hash, across two legs. We measured that the real hold window is four hours longer than the payer asked for, so Restante reads the clock off the channel itself. Twenty sends to an off phone: plain Fiber delivers none; Restante delivers all twenty." |
| 3:15 to 3:45 | Business | /business: fee only on delivery; agents run post offices; market table; real user quotes | "A half percent fee, only when it lands. The people who already serve offline villages, agents and charging kiosks, become the post offices." |
| 3:45 to 4:00 | Next | Roadmap line; end card with URL | "Next: Fiber's Hosted LSP, and a phone wallet with the node inside. Restante." |

## Mocked parts to call out on screen

- Recipient phones are hosted Fiber nodes that are really stopped and started; the phone hands its key to
  its node at delivery.
- Sender wallets are demo wallets.
- The supply-band replay runs one hour as one minute.

## Capture list

1. Landing hero at 1920x1080, light theme.
2. /try full flow at 1920x1080 (send, wait, power, stamp).
3. /try on 390x844 for a phone-sized cut.
4. /track for a never-wakes run and for a delivered run.
5. /verify with a delivery picked.
6. /proof scrolled slowly.
7. Terminal: `tasklist | findstr fnn` before and after the power button; a `list_channels` call showing `pending_tlcs` with the expiry.
