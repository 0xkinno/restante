# DISCOVERY

**Everyone assumes a held Fiber payment can wait as long as its invoice says. It cannot, and it is not
even the time the payer asked for: the real window is read from the channel.**

What we measured on Fiber testnet with fnn v0.10.1 (raw runs in `runs/`):

1. **The held TLC expires 4 hours later than the payer's `final_tlc_expiry_delta`.** On a one-hop payment
   from the sender to the post office, `list_channels` at the post office showed an expiry exactly
   14,400,011 ms after `now + final_tlc_expiry_delta` (`runs/probe-2026-12-18T05-15-53-193Z.json`, P2).
   The channel's own `tlc_expiry_delta` (4 h on testnet) is added. A wallet that computes the wait from
   the invoice is wrong by 4 hours; one that reads the channel is right.
2. **The receiving node gives a held payment back before that expiry by itself.** fnn v0.10.1 fails a
   held TLC back when `expiry < now + 160 min + 60 s`. Our P3 run checks this on a spare payment
   (`runs/probe-p3-*.json`; result in FINDINGS.md).
3. **A two-leg delivery must fit its second leg inside the first.** Leg 2 needs its own 4 h delta and
   about 79 min to settle before its own fail-back. So the last moment to send leg 2 is
   `expiry - 161 min - 79 min - 15 min`.
4. **The payer's `tlc_expiry_limit` must cover the final delta plus the channel's delta.** With less,
   route finding fails with `no path found`, the same words as for an offline phone (FINDINGS F1, F2).

So Restante computes every return time from the real TLC expiry it reads off the channel, prints it on
the receipt, and refuses to send leg 2 after the last safe moment.
