# PLATFORM_PROBE

How the Fiber platform behaved under the probes in FINDINGS.md, on Fiber testnet, fnn v0.10.1 (`d9b6bbd`),
native Windows build for the local stack and the Linux portable build for the hosted stack.

| Area | Observed |
|---|---|
| Node start to RPC answering | about 5 s (P6: 4.9 s after a kill) |
| Channel ready after a peer reconnects | under 5 s (P7: power button to leg 2 sent 4.8 s, including the node start) |
| Channel opening on testnet | all six channels `ChannelReady` within about 60 s (`runs/channels-open.log`) |
| Hold invoices on the same hash at two nodes | allowed (P4) |
| Settle leg 1 after leg 2 succeeds | 267 ms (P5) |
| Payment to a stopped node | fails in about 0.5 s, `PathFind error: no path found` (P1, counterfactual) |
| Held TLCs across a node restart | kept; all delivered after restart (P6, post-restart break run) |
| TLC expiry of a one-hop held payment | `final_tlc_expiry_delta + 4 h` (P2) |
| Route finding with a tight `tlc_expiry_limit` | fails with `no path found` unless the limit covers final delta + 4 h (F1) |
| Faucet | `POST https://faucet-api.nervos.org/claim_events`; one transient DNS failure, then funds within a minute |
| Hub cells | the post office's CKB split into 9 cells before accepting channels |
| Windows process model | fnn children die with their parent shell unless started detached (F4) |
| WSL on the build machine | WSL 2 could not start (HCS 0x8037010d on an old Windows build); the native Windows fnn binary was used instead |
