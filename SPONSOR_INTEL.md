# SPONSOR_INTEL

What the Fiber team has published, and what Restante takes from it.

| Source | What it says that matters here |
|---|---|
| fiber.world docs, overview and roadmap | Hold invoices, multi-path payments, watchtowers and cross-chain hubs are listed as done |
| Quick start: basic and multi-hop transfer | Channels open in about a minute on testnet; payments need a route to an online receiver |
| Network resources | Public testnet nodes, the faucet and the explorer (pudge.explorer.nervos.org) |
| Hosted LSP (v0.11.0-rc) | A hosted node that buffers payments for tenants who are offline, with delivery states Deferred, Dispatching, InFlight, SettlingUpstream, Succeeded, Failed. Marked release candidate; not for mainnet yet |
| `docs/lsp.md` and `docs/payment-lifecycle.md` at v0.11.0-rc2 | The state names Restante mirrors, and how a held payment moves |
| RPC reference at v0.10.1 | `new_invoice` with `payment_hash` makes a hold invoice; `settle_invoice` and `cancel_invoice` act on `Received` invoices; `list_channels` shows pending TLCs with their expiry |
| fnn v0.10.1 source | A received TLC is failed back when its expiry is less than about 161 minutes away |

## What this means for Restante

- The Fiber team's own newest work is about receiving while offline. Restante is that use case as a
  consumer product, running on the released fnn v0.10.1 with the same delivery model.
- The phrasing we use: "Restante runs the delivery model Hosted LSP formalises on fnn v0.10.1 today, and
  is built to move onto Hosted LSP when it leaves release candidate." We do not call our code Hosted LSP.
- Hosted LSP is not run in this build (stretch goal, not attempted). Nothing about it is claimed beyond
  the shared state names.
