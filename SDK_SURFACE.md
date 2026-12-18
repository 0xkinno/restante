# SDK_SURFACE

Every Fiber call Restante makes, where it is made, and why. Versions: `fnn` v0.10.1 (tag `v0.10.1`,
commit `d9b6bbd`), Fiber testnet (Pudge), currency `Fibt`. Hashing: `@ckb-ccc/core` `ccc.hashCkb`
(blake2b-256, personalisation `ckb-default-hash`), which is fnn's `hash_algorithm: "ckb_hash"`.

All calls go through one JSON-RPC client, `packages/fiber/src/rpc.ts`, and every call is counted in the
`fiber_calls` table (method, node, ok, ms) that `/stats` reports.

| RPC | Client method (file:line) | Used by (file:line) | Why |
|---|---|---|---|
| `new_invoice` with `payment_hash`, `hash_algorithm: "ckb_hash"`, `final_expiry_delta` | `newHoldInvoice` `packages/fiber/src/rpc.ts:112` | leg 1 at the post office `apps/post/src/server.ts:175`; leg 2 at the phone `apps/post/src/io.ts:83` | A hold invoice: the node gets only the hash, so it can never settle by itself. Same hash on both legs |
| `new_invoice` (plain) | `newPlainInvoice` `packages/fiber/src/rpc.ts:126` | counterfactual and P1 only `scripts/proof/counterfactual.ts` | The control group: an ordinary invoice |
| `send_payment` with `final_tlc_expiry_delta`, `tlc_expiry_limit`, `timeout` | `sendPayment` `packages/fiber/src/rpc.ts:138` | leg 1 from the sender `apps/post/src/server.ts:189`; leg 2 from the post office `apps/post/src/io.ts:71` | Pays each leg with an explicit expiry so the return clock is predictable (finding F1) |
| `get_invoice` | `getInvoice` `packages/fiber/src/rpc.ts:131` | `apps/post/src/io.ts:66`, `:87` | Is leg 1 held (`Received`) at the post office; has leg 2 reached the phone |
| `settle_invoice` | `settleInvoice` `packages/fiber/src/rpc.ts:132` | phone settles leg 2 `apps/post/src/io.ts:90`; post office settles leg 1 `apps/post/src/io.ts:69` | The secret from the phone opens leg 2, then the same secret opens leg 1 |
| `cancel_invoice` | `cancelInvoice` `packages/fiber/src/rpc.ts:135` | `apps/post/src/io.ts:70`, `apps/post/src/server.ts:194` | Returns the money to the sender at the return time or on recall |
| `get_payment` | `getPayment` `packages/fiber/src/rpc.ts:146` | `apps/post/src/io.ts:77` | Learns the secret once leg 2 succeeds; detects failed leg-2 sessions (finding F3) |
| `list_channels` | `listChannels` `packages/fiber/src/rpc.ts:103` | `apps/post/src/io.ts:37`, `:68`; TLC reader `packages/fiber/src/tlc.ts:35` | Reads the real TLC expiry of leg 1 (finding P2) and the phone channel's state and liquidity |
| `list_peers` | `listPeers` `packages/fiber/src/rpc.ts:102` | `apps/post/src/io.ts:37` | Is the phone's node connected |
| `connect_peer` | `connectPeer` `packages/fiber/src/rpc.ts:101` | `apps/post/src/io.ts:59` | Dials the phone's node when it wakes |
| `node_info` | `nodeInfo` `packages/fiber/src/rpc.ts:100` | `/health` in `apps/post/src/server.ts` | Measured node status |
| `open_channel` | `openChannel` `packages/fiber/src/rpc.ts:106` | `scripts/channels.ts` | Set-up only: the six channels in `infra/fnn/channels.json` |

Pure functions built on these:

| Function | File | What |
|---|---|---|
| `newSecret`, `paymentHash`, `opens` | `packages/fiber/src/hash.ts:11`, `:16`, `:25` | The secret is made on the phone; only `ckb_hash(secret)` leaves it |
| `findTlcs`, `heldExpiry` | `packages/fiber/src/tlc.ts:23`, `:35` | Find the held TLC for a hash in `list_channels` (Committed only) |
| `planLeg1`, `clock`, `mayDispatch` | `packages/post/src/clock.ts:45`, `:72` | The return clock |
| `verifyRecord` | `packages/post/src/verify.ts:12` | The same checks the `/verify` page runs in the browser |

## Not used, so not claimed

- `pubsub` / `subscribe_store_changes`: the module is enabled on every node, but the post office polls
  (`get_invoice`, `list_channels`) every 3 seconds instead. Not claimed.
- Multi-path payments, watchtowers, cross-chain hubs, UDT channels: not used.
- Hosted LSP (fnn v0.11.0-rc2): not run. Restante runs the delivery model Hosted LSP formalises, on fnn
  v0.10.1 today, and is built to move onto Hosted LSP when it leaves release candidate.
- `@nervosnetwork/fiber-js` (browser node): not shipped in this build. Phones are hosted nodes that are
  really stopped and started.
