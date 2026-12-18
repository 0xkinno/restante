# MILESTONE

| When (UTC, 18 Dec 2026) | Milestone | Evidence |
|---|---|---|
| early morning | Repository, guardrails, attribution checks, probe questions pre-registered | first commits by 0xkinno |
| 05:00 | Seven fnn v0.10.1 nodes funded on testnet; six channels ChannelReady | `infra/fnn/channels.json` |
| 05:14 | Kill check passed: a payment delivered to a phone that was off at send time; a recall returned | `runs/spike-relay-*.json` |
| 05:15 | Probes P1, P2, P4 to P7 | `runs/probe-2026-12-18T05-15-53-193Z.json` |
| 05:31 | Counterfactual: plain Fiber 0 of 20, Restante 20 of 20 | `runs/counterfactual-*.json` |
| 05:32 to 05:36 | Wrong secret, double wake, never wakes, late wake: all pass | `runs/break-*.json` |
| 06:10 | Unattended delivery: woken by a timer after 37 min, landed 4.7 s later | `runs/break-unattended-land-*.json` |
| 06:20 | Web app live on Vercel; 126 page checks clean | `docs/ui-report.json` |
| 06:32 | Unattended return: 3 payments back on their own clocks, worst 2.0 s late | `runs/break-unattended-*.json` |
