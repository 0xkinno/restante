# TASK.md: Restante

## Phase 0: guardrails and gates (MUST)
- [x] Git identity 0xkinno, commit-msg hook, .claude/settings.json, attribution workflow, ci.yml
- [x] reference/ cloned (Section 17) and gitignored; reference/BEAT.md written
- [x] RULES_EXTRACT.md, LANE_MAP.md, SPONSOR_INTEL.md, MOMENT.md, THESIS.md, RISK.md (LANE_MAP.md in reference/)
- [ ] Empty Vercel deploy at final URL; empty /health on host; scripts/reachability.mjs; Vercel live at restante-nu.vercel.app; API via tunnel until the hosted Space has keys
- [x] Human list sent to Kinnoski once (Section 16)

## Phase 1: nodes (MUST)
- [x] fnn v0.10.1 installed on host; ckb IPv4 proxy if needed; native Windows fnn.exe locally; Linux portable in infra/hf/Dockerfile
- [x] keys + faucet + configs for post, ifeoma, sender2, mama, guest1-3
- [x] post cells split; channels open and ChannelReady; channels.json with explorer links
- [x] systemd units; phone power helper (stop/start fnn@mama) works; no systemd on this host: the API supervises fnn processes directly (real stop/start)

## Phase 2: mechanism (MUST)
- [x] packages/fiber rpc, hash, tlc reader
- [x] packages/post clock.ts + tests (min, caps, 14-day ceiling, edges)
- [x] packages/post relay.ts state machine + tests on fake node
- [x] spike-relay: delivered with mama off at send; returned on clock
- [x] FINDINGS questions committed, then probes P1-P7 run; PLATFORM_PROBE.md, FINDINGS.md, DISCOVERY.md (P3 result pending at its expiry)
- [x] Kill check passed

## Phase 3: API (MUST)
- [x] all endpoints in 8.4; fiber_calls counter; reconcile on restart; rate limit and caps
- [ ] Caddy TLS on sslip.io; reachability check passes; replaced: quick tunnel now, Hugging Face Space (infra/hf) once HF keys are provided

## Phase 4: web (MUST)
- [x] DESIGN.md, tokens, fonts, mark and wordmark SVG
- [x] landing with hero SVG, capsule nav, wallet chip, power disconnect, theme toggle
- [x] /try, /send, /phone/[id], /track/[id], /post-office, /verify, /proof, /business
- [x] streaming progress; prebuilt last real delivery on landing
- [x] Playwright captures all viewports, zero console errors, no overlaps, axe clean, both themes (126 pages, 0 problems; docs/ui-report.json)
- [x] design pass 1 logged; design pass 2 logged

## Phase 5: browser node (SHOULD)
- [x] fiber-js phone node via wss; settle in tab; or FINDINGS entry explaining why not; not built: FINDINGS.md, 'Why the phone node is hosted'

## Phase 6: proof (MUST)
- [x] counterfactual run
- [x] supply-band replay (40+ sends), NERC bands cited; run 1 done (42 sends, 0 lost, 0 late), run 2 after the F5 fix running
- [x] never wakes, late wake, post restart, wrong secret, double wake runs; all PASS (post restart: node and API killed with 5 held, all 5 delivered)
- [x] fault switch documented
- [ ] unattended overnight delivery recorded; unattended delivery (37 min, nobody watching) and 60 min unattended return PASS; not overnight
- [ ] real-user validation collected (from Kinnoski) into EVIDENCE.md
- [x] facts.mjs, FACTS.json, check-facts in CI; /stats durable since launch

## Phase 7: Hosted LSP probe (STRETCH)
- [ ] v0.11.0-rc2 devnet buffered delivery attempted; FINDINGS updated

## Phase 8: mainnet micro run (STRETCH, ask first)
- [ ] approved by Kinnoski; one delivery + one return; tx links

## Phase 9: ship (MUST)
- [x] SDK_SURFACE.md with file:line
- [x] README per Section 12; PROOF.md, EVIDENCE.md, MILESTONE.md, JUDGE.md
- [x] guided tour (SHOULD); 6 steps, keyboard, ?tour=1
- [ ] video recorded and uploaded (Kinnoski uploads)
- [ ] red-team round clean (REDTEAM_LOG.md)
- [x] SUBMISSION_CKBOOST.md mirrors live form; handed to Kinnoski (draft; user rewrites in own words)
- [ ] tag v1.0-submitted; deployment frozen; nodes kept running
