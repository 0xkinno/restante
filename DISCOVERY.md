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
   held TLC back when `expiry < now + 160 min + 60 s`. Our P3 run, interrupted by a real outage, found the sharper edge: if nobody is running at that moment,
   the paying node force-closes the whole channel on restart (FINDINGS F6). So the post office must release
   early and must stay up.

So Restante computes every return time from the real TLC expiry it reads off the channel, prints it on
the receipt, and refuses to send leg 2 after the last safe moment.
