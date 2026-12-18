# TASK.md: Restante

## Phase 0: guardrails and gates (MUST)
- [ ] Git identity 0xkinno, commit-msg hook, .claude/settings.json, attribution workflow, ci.yml
- [ ] reference/ cloned (Section 17) and gitignored; reference/BEAT.md written
- [ ] RULES_EXTRACT.md, LANE_MAP.md, SPONSOR_INTEL.md, MOMENT.md, THESIS.md, RISK.md
- [ ] Empty Vercel deploy at final URL; empty /health on host; scripts/reachability.mjs
- [ ] Human list sent to Kinnoski once (Section 16)

## Phase 1: nodes (MUST)
- [ ] fnn v0.10.1 installed on host; ckb IPv4 proxy if needed
- [ ] keys + faucet + configs for post, ifeoma, sender2, mama, guest1-3
- [ ] post cells split; channels open and ChannelReady; channels.json with explorer links
- [ ] systemd units; phone power helper (stop/start fnn@mama) works

## Phase 2: mechanism (MUST)
- [ ] packages/fiber rpc, hash, tlc reader
- [ ] packages/post clock.ts + tests (min, caps, 14-day ceiling, edges)
- [ ] packages/post relay.ts state machine + tests on fake node
- [ ] spike-relay: delivered with mama off at send; returned on clock
- [ ] FINDINGS questions committed, then probes P1-P7 run; PLATFORM_PROBE.md, FINDINGS.md, DISCOVERY.md
- [ ] Kill check passed

## Phase 3: API (MUST)
- [ ] all endpoints in 8.4; fiber_calls counter; reconcile on restart; rate limit and caps
- [ ] Caddy TLS on sslip.io; reachability check passes

## Phase 4: web (MUST)
- [ ] DESIGN.md, tokens, fonts, mark and wordmark SVG
- [ ] landing with hero SVG, capsule nav, wallet chip, power disconnect, theme toggle
- [ ] /try, /send, /phone/[id], /track/[id], /post-office, /verify, /proof, /business
- [ ] streaming progress; prebuilt last real delivery on landing
- [ ] Playwright captures all viewports, zero console errors, no overlaps, axe clean, both themes
- [ ] design pass 1 logged; design pass 2 logged

## Phase 5: browser node (SHOULD)
- [ ] fiber-js phone node via wss; settle in tab; or FINDINGS entry explaining why not

## Phase 6: proof (MUST)
- [ ] counterfactual run
- [ ] supply-band replay (40+ sends), NERC bands cited
- [ ] never wakes, late wake, post restart, wrong secret, double wake runs
- [ ] fault switch documented
- [ ] unattended overnight delivery recorded
- [ ] real-user validation collected (from Kinnoski) into EVIDENCE.md
- [ ] facts.mjs, FACTS.json, check-facts in CI; /stats durable since launch

## Phase 7: Hosted LSP probe (STRETCH)
- [ ] v0.11.0-rc2 devnet buffered delivery attempted; FINDINGS updated

## Phase 8: mainnet micro run (STRETCH, ask first)
- [ ] approved by Kinnoski; one delivery + one return; tx links

## Phase 9: ship (MUST)
- [ ] SDK_SURFACE.md with file:line
- [ ] README per Section 12; PROOF.md, EVIDENCE.md, MILESTONE.md, JUDGE.md
- [ ] guided tour (SHOULD)
- [ ] video recorded and uploaded (Kinnoski uploads)
- [ ] red-team round clean (REDTEAM_LOG.md)
- [ ] SUBMISSION_CKBOOST.md mirrors live form; handed to Kinnoski
- [ ] tag v1.0-submitted; deployment frozen; nodes kept running
