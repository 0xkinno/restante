# RISK

| Risk | Bound | How |
|---|---|---|
| Sender loses money | 0 | The payment either lands at the owner of the hash or is cancelled back. The post office cannot settle leg 1 without the secret only the phone has |
| Post office loses money | Bounded by the clock | It fronts leg 2. If it could not settle leg 1 in time it would lose leg 2's amount. `last_dispatch_at` leaves 79 min for leg 2 plus a 15 min margin, and the clerk refuses to send leg 2 after it (fail closed). Tested by the late wake run and by `RESTANTE_FAULT=late-dispatch` |
| Liquidity | Per phone | The post office's outbound balance to each phone caps what can wait for it. Shown in `/health` and on the post office page |
| TLC slots | 110 per channel | Fiber allows 125 in-flight TLCs per channel direction; admission control stops at 110 held deliveries |
| Rounding | None | Amounts are integer shannons, never floats. The fee rounds up for the sender, never down for the recipient |
| Abuse of the public demo | Capped | Per-IP rate limits; a daily cap on demo sends (`RESTANTE_DAILY_CAP_CKB`); demo amounts of 1 to 10 CKB |
| Exposed nodes | None | Node RPC binds 127.0.0.1 only. Only the Restante API is public |
| Key loss | Recoverable | Node keys are encrypted by fnn; plain backups live outside the repository |
| Network | Testnet | Testnet only. Any mainnet run is capped and needs an explicit yes |
