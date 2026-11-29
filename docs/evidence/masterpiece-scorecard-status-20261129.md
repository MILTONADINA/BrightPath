# Masterpiece scorecard status, 2026-11-29

Head: 6417831f0f8a05fdc0c782125a5aa3a81219018c. Read-only; no code changed, no gate run by this job.

Measurement: dev f968c0a7c5 census (gates-census-dev.tsv, 11-28 19:24 to 11-29 02:03 CST); PR #834 later repaired [27] and [83] but they were not re-measured.

Retained evidence: the census table is ~/Library/Application Support/BrightPath/tools/session-20261127/gates-census-dev.tsv (sha256 5f08474a9e9c83959cebf5906e0686cff2c8d06044a4f94a9a290371608bd53d); its per-section logs (gate-N.log) are in gates-census-dev-logs/ beside it. They are retained outside the repository, so no log cited below can be opened from a clone. Every figure taken from the census or a gate-N.log is of dev f968c0a7c5, not of this branch's head; a row marked 'measured on f968c0a7c5; not re-measured on this head' has not been run on this head.

- Not in the census table (never measured): sections 14a, 14b, 15b, 17, 56, 61, 66, 71. Section 83 FAIL ('cross-repo staff--us-17-1-payroll-separation, 2/3, floor 3') is not scored by any row; repaired by #834, not re-measured.
- scripts/masterpiece/convergence_decision.py:64 tier_a_verdict reads only two receipts (canonical backend and ci-local-gates), and INV-VERIFY-088 (PLATFORM_INVARIANTS_SPEC.md:14870) says a CURRENT ci-local-gates receipt leaves no PENDING-GATE row. So the code no longer scores A5, A9, A13 individually, while MASTERPIECE_WORKFLOW.md:345-358 still marks four rows PENDING-GATE. The two disagree; this table follows the document's rows.
- Gate 32 and gate 41 failures at the census head may be fixed by later commits (077ef59995, 7d6a811afe); I did not run them.

## A1: TypeScript compiles on all surfaces, zero errors; portal is real tsc -b

- status: MET
- measurement: measured on f968c0a7c5; not re-measured on this head
- gate: [9] scripts/ci-local-gates.sh:431 (portal tsc ratchet, scripts/portal-typecheck-ratchet.sh invoked at scripts/ci-local-gates.sh:451); [6] scripts/ci-local-gates.sh:319 backend; [23] scripts/ci-local-gates.sh:1245 shared; [21] scripts/ci-local-gates.sh:1060 web builds; [40] scripts/ci-local-gates.sh:1719 flutter analyze
- pending_gate: not a PENDING-GATE row
- evidence: apps/portal/.typecheck-baseline holds 0. Census: '9 PASS 129s', '6 PASS 123s', '23 PASS 4s', '21 PASS 2614s'. gate-9.log: 'portal E2E typecheck surface: 150/150 exact files, 0 errors'. Caveat: the portal check is a ratchet over a baseline (now 0), not a hard 'tsc -b' call.
- next: Nothing for the number. Optional tightening: make the ratchet a hard zero (drop the baseline file) so the row reads literally.

## A2: Backend tests and coverage: zero failures; coverage >= 99/99/99/81 from canonical receipt bound to H

- status: NOT_MET
- measurement: measured on f968c0a7c5; not re-measured on this head (the stale-receipt failure was also re-run on this head, as the evidence line says; the receipt and coverage were not)
- gate: [28] scripts/ci-local-gates.sh:1369 (canonical receipt fail-closed and current); runner scripts/canonical-backend-verification.mjs; Tier A reader scripts/masterpiece/convergence_decision.py:64 (tier_a_verdict)
- pending_gate: not a PENDING-GATE row
- evidence: Census '28 FAIL 62s'. gate-28.log line 325: 'FAIL: canonical backend receipt is stale: backend dependencies changed (8cf4fc453cf2 -> 0c0f7c271e80)'. Re-run today on this head: 'FAIL: canonical backend receipt is stale: backend dependencies changed (8cf4fc453cf2 -> cb5be7f14641)'. Gate-28.log line 10 also: 'FAIL: R122 verification wiring (exit 1, 46/47, floor 43)'. No current receipt, so coverage is unread.
- next: Run 'node scripts/canonical-backend-verification.mjs run' at the final head (needs a live Docker daemon; I was barred from docker). Then fix the one failing R122 wiring test (46/47) in [28]. Receipt must be re-run after every backend dependency change.

## A3: Portal unit tests: zero failures

- status: MET
- measurement: measured on f968c0a7c5; not re-measured on this head
- gate: [21] scripts/ci-local-gates.sh:1060 (portal Vitest in 3 shards)
- pending_gate: not a PENDING-GATE row
- evidence: Census '21 PASS 2614s'. gate-21.log: 'PASS: portal Vitest — 27697 tests across 3 isolated shards'.
- next: None.

## A4: Flutter analyze and tests: zero errors and failures

- status: MET
- measurement: measured on f968c0a7c5; not re-measured on this head
- gate: [40] scripts/ci-local-gates.sh:1719; [58] scripts/ci-local-gates.sh:1770; [22] scripts/ci-local-gates.sh:1238
- pending_gate: not a PENDING-GATE row
- evidence: Census '40 PASS 212s'. gate-40.log: 'PASS: flutter analyze — 0 errors, 0 warnings, 0 infos' and 'PASS: flutter test — 4614 passed (floor 2916)'.
- next: None.

## A5: Backend mutation score, diff-scoped over allowlisted modules; Stryker high 80 / low 60

- status: NO_GATE
- gate: NONE
- pending_gate: STILL PENDING. stryker.conf.js exists at the repo root but is a leftover portal-style config (mutate src/lib/**, src/hooks/**, testRunner vitest, thresholds high 80 / low 60 / break 50, reporter 'dashboard'); it is not in package.json or backend/package.json, not called by scripts/ci-local-gates.sh or any workflow, and no spec clause cites it. No backend Stryker config, no diff-scoping, no allowlist, no receipt field. MASTERPIECE_WORKFLOW.md:345 still says PENDING-GATE.
- evidence: grep 'stryker' over scripts, package.json, backend/package.json, scripts/ci-local-gates.sh returned no hit; only stryker.conf.js (root) and MASTERPIECE_WORKFLOW.md mention it.
- next: Gate must: (1) read an allowlist of backend modules (file, content-hashed, ratchet-up-only); (2) run Stryker with the jest runner on the files changed vs the merge base within the allowlist; (3) compute the score, compare to a checked-in per-module baseline that can only rise, report high 80 / low 60; (4) write the score and allowlist into the canonical receipt. It plugs in as a new section in scripts/ci-local-gates.sh (next free number, 92 at this HEAD) plus a field in scripts/canonical-backend-verification.mjs that tier_a_verdict reads. Clause: a new INV-VERIFY-xxx in PLATFORM_INVARIANTS_SPEC.md with 'Enforced by: gate [92]' and a falsifiable 'Falsified by' (score drop, allowlist shrink, receipt without score). Size: new tool, dependency, and hours of mutation run time; needs a pinned install (agent can build it locally).

## A6: Semgrep invariant ratchet: count <= .semgrep-baseline, down only; fingerprints kept

- status: MET
- measurement: measured on f968c0a7c5; not re-measured on this head
- gate: [8] scripts/ci-local-gates.sh:414 (scripts/semgrep-invariants-ratchet.sh); baseline-file reader scripts/semgrep-baseline.py; clause INV-VERIFY-076 (PLATFORM_INVARIANTS_SPEC.md:13611) is PROCESS per scripts/ci-local-gates.sh:2131
- pending_gate: not a PENDING-GATE row
- evidence: .semgrep-baseline holds 0. Census '8 PASS 101s'. gate-8.log: 'semgrep invariants: 0 findings / 0 fingerprints (baseline 0 / 0)' and 'PASS'.
- next: None for the number. Gap: the 'rule edit keeps every fingerprint' half is PROCESS only (INV-VERIFY-076), so it is not machine-scored.

## A7: Spec-driven clause coverage: no clause without an enforcing gate beyond the ratcheted UNENFORCED baseline

- status: NOT_MET
- measurement: measured on f968c0a7c5; not re-measured on this head. This head differs: scripts/check-spec-traceability.mjs on this head prints '389 clauses, 102 gates, 375 mechanical, 14 PROCESS, 0 UNENFORCED', not the census figures (388, 100, 373, 15). The verdict NOT_MET stands on the failed GRAPH-RUNTIME check of the census run; commits 077ef59995 and 7d6a811afe are in this head and may have fixed it; nobody re-ran gate [41] on this head
- gate: [41] scripts/ci-local-gates.sh:1781 (scripts/check-spec-traceability.mjs, called scripts/ci-local-gates.sh:1807); baseline scripts/.spec-unenforced-baseline
- pending_gate: not a PENDING-GATE row
- evidence: The A7 number is met: scripts/.spec-unenforced-baseline shows unenforced 0, and gate-41.log line 61: 'spec traceability: 388 clauses, 100 gates, 373 mechanical, 15 PROCESS, 0 UNENFORCED, 388 falsifiable / 0 not, 388 justified'. But the scoring section failed: census '41 FAIL 14156s'; gate-41.log lines 101-107: '"reason": "CHECK_FAILED"', '"state": "FAILED"' for task GRAPH-RUNTIME (elapsed 13559 s). The first literal FAIL text in the log is the section line 'SECTION [41]: FAIL'. Later commit 7d6a811afe touches gate 41 fixtures; not re-measured.
- next: Re-run [41] alone on the current head; the failing piece is the GRAPH-RUNTIME check inside it (scripts/masterpiece/test_engineering_graph_runtime.py via the graph recipe), not the traceability count. If it passes, A7 is MET.

## A8: OpenAPI and Dart SDK freshness: zero drift

- status: NOT_MET
- measurement: measured on f968c0a7c5; not re-measured on this head. PR #834 (merge 303ffe12e9, in this head) repaired [27] after the census; neither [27] nor [56] was re-run on this head, and [56] is absent from the census. The verdict NOT_MET stands on the census run only
- gate: [25] scripts/ci-local-gates.sh:1279; [26] scripts/ci-local-gates.sh:1285 (scripts/check-openapi-freshness.mjs); [27] scripts/ci-local-gates.sh:1296 (scripts/mobile-dart-sdk.sh); [63] scripts/ci-local-gates.sh:2062; [56] scripts/ci-local-gates.sh:2022
- pending_gate: not a PENDING-GATE row
- evidence: Census '25 PASS 4s', '26 PASS 218s', '63 PASS 1s', '27 FAIL 682s'. gate-27.log line 3: 'FAIL: mobile Dart SDK freshness (exit 1):'; line 12: 'FAIL: packages/dart-sdk/mobile is stale or was not generated from backend/openapi.json'. PR #834 (merge 303ffe12e9, ancestor of this HEAD) repaired [27], but I did not re-measure it. HEAD commit 6417831f0f also says gate 56 baseline 'waits for regenerated openapi.json'; [56] is absent from the census.
- next: Re-run [27] and [56]. If openapi.json is regenerated for [56], re-run 'bash scripts/mobile-dart-sdk.sh --write' and review the whole diff, then [25]/[26]/[27] again.

## A9: Wire-contract round trip: zero @db.Decimal / @db.Date fields whose serialized type differs from backend/openapi.json

- status: NO_GATE
- gate: NONE
- pending_gate: STILL PENDING. INV-VERIFY-078 (PLATFORM_INVARIANTS_SPEC.md:13659) says 'Enforced by: PROCESS' and 'The per-field round trip has no mechanical gate and is not counted'. [47] (scripts/check-prisma-applied-native-types.mjs, ci-local-gates.sh:1902) compares Prisma native types to applied DDL ('PASS: 3064 Prisma date/money native types match 474 applied tables'), which is a different comparison. scripts/check-dto-column-bounds.mjs reads @db.Decimal for bounds only. No script compares serialization with openapi.json.
- evidence: grep 'Decimal|round.trip|wire-contract' over scripts/*.mjs and ci-local-gates.sh found only check-dto-column-bounds.mjs (DTO bounds).
- next: Gate must: parse backend/prisma/schema.prisma for every @db.Decimal and @db.Date field, locate the field in backend/openapi.json response schemas (via the DTO or serializer that carries it), serialize a sample through the real serializer (backend test), and fail when the JSON type or format differs from the declared one (Decimal -> string; Date -> string/date), and when a field is absent from the sample. Zero mismatches; the field inventory is a floor (gate [35] style). It plugs in as a backend test run by the canonical runner plus a script section in ci-local-gates.sh. Clause: rewrite INV-VERIFY-078 'Enforced by' from PROCESS to the new gate number. Debt unknown: the R123 run found 44 mismatches in one change (spec text); the real count is unmeasured. Agent can build it locally.

## A10: Ledger integrity (stopping condition rules)

- status: NOT_MET
- measurement: section [66] was never measured (absent from the census); the ledger counts are a read of scripts/masterpiece/state.json on this head; every census figure cited here is of f968c0a7c5 and not re-measured on this head
- gate: [66] scripts/ci-local-gates.sh:2127 runs scripts/masterpiece/ledger_integrity.py (line 2142: 'python3 -B scripts/masterpiece/ledger_integrity.py --state scripts/masterpiece/state.json --root .') plus test_ledger_integrity.py, test_convergence_decision.py; Tier A reader convergence_decision.py:100-130 (_open_critical_hypotheses, _open_binding_mediums, _unrecorded_budgets)
- pending_gate: GATE HAS LANDED (the document is stale at MASTERPIECE_WORKFLOW.md:354). Clauses 067/069/073/074/075 are mechanical under [66]; 066/068/070/071/072/076/077/078 are PROCESS (ci-local-gates.sh:2131). Part of INV-VERIFY-075 (three fresh passes, revert proof, skip count) is PROCESS.
- evidence: Section [66] is not in the census table (no gate-66.log), so I have no measurement of it. State read with python3 from scripts/masterpiece/state.json: 197 ledger entries; open: 14 BINDING low, 12 HYPOTHESIS medium, 0 high/critical open; unadjudicated_critical_category_hypotheses 0; cycles 11; redesigns all 0 (11 modules). The stopping condition also lists up to three enumerated residual mediums: the 12 HYPOTHESIS mediums need adjudication, which this read does not show.
- next: Run [66] on the current head. Then adjudicate the 12 HYPOTHESIS mediums and 14 BINDING lows (docs/evidence/gate66/proofs-*.json hold the revert proofs). The three-fresh-process pass for each CLOSED finding is PROCESS and unmeasured.

## A11: God-file and bounded-query guards: zero violations

- status: MET
- measurement: measured on f968c0a7c5; not re-measured on this head
- gate: [1] scripts/ci-local-gates.sh:225; [2] :232; [3] :241; [4] :256; [5] :267; [5a] :311
- pending_gate: not a PENDING-GATE row
- evidence: Census '1 PASS 23s','2 PASS 5s','3 PASS 72s','4 PASS 11s','5 PASS 5s','5a PASS 14s'. gate-5.log: 'PASS: 7823 backend files, 1636 findMany calls, zero unbounded'; gate-1.log 'PASS (1318 files)'; gate-3.log 'PASS (4939 files)'.
- next: None.

## A12: Migrations rebuild the schema from empty and match Prisma

- status: MET
- measurement: measured on f968c0a7c5; not re-measured on this head
- gate: [60] scripts/ci-local-gates.sh:2089 (INV-DATA-001); also [31] :1457, [62] :2053, [69] :2146
- pending_gate: not a PENDING-GATE row
- evidence: Census '60 PASS 68s'; gate-60.log: 'SECTION [60]: PASS' and 'selftest ok: 11 planted drifts'. Caveat: [60] is the PGlite-tier replay; the full Postgres replay needs Docker and is not shown here.
- next: None for the row as scored.

## A13: Skip ratchet: skipped tests may not rise; every skip carries a ledger identifier

- status: NO_GATE
- measurement: measured on f968c0a7c5; not re-measured on this head
- gate: NONE (no generic gate). Partial pins only: [32] scripts/verify-portal-security-report.mjs:502 pins the portal Playwright skip total; [12] ci-local-gates.sh:587 fails on IGNORED Deno tests
- pending_gate: STILL PENDING. INV-VERIFY-075 (PLATFORM_INVARIANTS_SPEC.md:13589) requires the count of .skip(, .only(, xit(, xdescribe( in test files not to rise and a ledger id on every skip, but its 'Enforced by' says 'the skip count is not checked here'. grep 'skip' in ci-local-gates.sh found no counting gate.
- evidence: The one skip number I can read is gate-32.log: 'FAIL: portal E2E report: skip total is 61' (census '32 FAIL 195s'); that gate pins staging-only E2E skips, not .skip( occurrences. Commit 077ef59995 (after the census) dropped rows from that inventory; not re-measured.
- next: Gate must: count .skip( / .only( / xit( / xdescribe( occurrences across backend, portal, shared, edge and Flutter (skip:) test files, compare with a checked-in baseline file that may only shrink (use scripts/semgrep-baseline.py style parsing, add a floor so an empty walk fails), and require a ledger-id marker comment on each. It plugs in as a new section in ci-local-gates.sh (92+) and must be cited by INV-VERIFY-075 'Enforced by' in place of 'not checked here'. Debt size: unknown, not counted by this read. Agent can build it locally.

## B1: Critical-journey end-to-end tests: zero failures

- status: NEEDS_TARGET
- measurement: measured on f968c0a7c5; not re-measured on this head
- gate: [32] scripts/ci-local-gates.sh:1483 (portal Chromium E2E on a production build); [21] :1060; staging specs under apps/portal/e2e/list-a-*.spec.ts
- evidence: Evidence: docs/evidence/staging-journeys-20261127-run5b.md results table: Total run 5b 55 passed, 15 failed, 5 did not run (local Docker staging stack B, synthetic data). gate-32.log: '74 passed' and 'FAIL: portal E2E report: skip total is 61'.
- next: Missing: a run with zero failed and zero did-not-run of the critical-journey list on the exact release commit and staging stack (list-a-grades 0/1/0/5 and full-school-ops-b 6/12 still failing in run 5b). An agent can run this locally on the self-host stack with synthetic data; whether a local run counts as the 'target environment' is an owner decision.

## B2: Lab Core Web Vitals: LCP <= 2.5 s, INP <= 200 ms, CLS <= 0.1

- status: NEEDS_TARGET
- measurement: measured on f968c0a7c5; not re-measured on this head
- gate: [24] scripts/ci-local-gates.sh:1272 (checks only that .github/workflows/performance.yml is fail-closed); [19] :1007
- evidence: Census '24 PASS 2 s' proves workflow wiring only. No file under docs/evidence, docs/security or docs/deployment records an LCP/INP/CLS measurement (docs/ops/MONITORING.md mentions LCP only).
- next: Missing: a Lighthouse/lab run on the built portal with recorded LCP, INP, CLS per critical journey and a versioned threshold file. An agent can run Lighthouse locally against the self-host stack; mobile-throttled numbers on a representative device profile need B6's device.

## B3: Zero axe violations on critical journeys; manual WCAG 2.2 AA pass on a low-end Android device

- status: NEEDS_TARGET
- measurement: measured on f968c0a7c5; not re-measured on this head
- gate: apps/portal/e2e/ux-accessibility-critical-journeys.spec.ts (13 'axe' references) inside [32] scripts/ci-local-gates.sh:1483
- evidence: Automated axe spec exists and runs inside gate [32] (which fails on its skip count, so the axe result is not isolated in the census). No manual WCAG 2.2 AA record found in docs/evidence (a 'WCAG' grep hits only docs/release/V1_PREFLIGHT_EVIDENCE.md and rows-e-own-feature-20261127.md).
- next: Missing: an isolated axe result on the critical journeys, and a signed-off manual WCAG 2.2 AA pass on a low-end Android device. Agent can run the axe half locally; the manual half needs a physical device and a human.

## B4: OWASP ASVS 5.0 Level 2: every L2 requirement mapped to evidence or N/A with reason

- status: NEEDS_TARGET
- gate: None
- evidence: No ASVS mapping exists: grep 'ASVS' over docs/security, docs/evidence, docs/ops found nothing; hits are only MASTERPIECE_WORKFLOW.md, docs/SECURITY_AUDIT_REPORT.md and old docs/audit round files.
- next: Missing: a requirement-by-requirement matrix (ASVS 5.0 L2) citing a gate, test or document per row or an N/A reason. An agent can draft it from existing gates and clauses; the N/A reasons and the sign-off need an owner or independent reviewer.

## B5: Restore drill from off-platform backup into a clean arm64 instance, migrations applied, smoke green; RPO/RTO recorded

- status: NEEDS_TARGET
- gate: docs/ops/recovery-rehearsals/ (receipt schema), docs/ops/SELFHOST_RUNBOOK.md section 3.3; no registered gate
- evidence: docs/ops/recovery-rehearsals/2026-11-28-local-synthetic-backup-restore.json: measuredRtoSeconds 12, measuredRpoSeconds 22, realArtifact false; its scenario text says 'row counts verified; migrations and smoke E2E not covered'.
- next: Missing: a drill from a real off-platform backup (realArtifact true), into a clean arm64 instance, with migrations applied and smoke tests green. The local synthetic leg an agent can repeat; the real artifact and off-platform copy need the owner/production.

## B6: Low-end Android and adverse-network measurement, versioned, per enabled journey

- status: NEEDS_TARGET
- gate: None
- evidence: docs/evidence/native/adr-012-real-device-nokia61plus-20261127.md (a Nokia 6.1 Plus, owner-supplied) and adr-012-real-device-s23-20261127.md (a high-end S23 Ultra, which the file says is not low-end). These test ADR-012 custody, not journey timing; the native release profile stays disabled.
- next: Missing: per-journey timing and memory on a low-end device under a throttled network, with a versioned threshold file. Needs the physical device (the owner has one); an agent cannot produce it without it.

## B7: Zero direct browser Auth calls in production paths

- status: MET
- measurement: measured on f968c0a7c5; not re-measured on this head
- gate: [45a] scripts/ci-local-gates.sh:1883 (scripts/check-browser-supabase-zero-witness.mjs); [8] scripts/ci-local-gates.sh:414 (scripts/check-direct-db-calls.mjs)
- evidence: Census '45a PASS 6s'; gate-8.log: 'PASS: 5686 portal/marketing/Flutter source files contain no direct Supabase business tran…'. Source-level only; no check of the deployed bundle.
- next: None for source. A bundle-level check of the deployed artifact is covered in part by [76] (canary leak scan), not by this row's gate.

## B8: Security headers, CSP and pins: pass

- status: NEEDS_TARGET
- measurement: measured on f968c0a7c5; not re-measured on this head
- gate: [29] scripts/ci-local-gates.sh:1432 (scripts/check-portal-csp.mjs); [7] :370; [7c] :407; [77] :2504
- evidence: Census '29 PASS 0s' (gate-29.log: 'PASS: portal CSP is singular in vercel.json … profile FIRST_SCHOOL_PORTAL_V1'), '7 PASS', '7c PASS', '77 PASS 4s'. These read config, not the headers a deployed host actually serves.
- next: Missing: a header capture from the running target (self-host stack or staging) compared with the policy. An agent can produce it locally with curl against the self-host stack.

## B9: Release profile approved: journeys, offline portion, languages, providers, module set by hash, hosting

- status: NEEDS_TARGET
- gate: docs/product/receipts/PROFILE-R1-FIRST_SCHOOL_PORTAL_V1.md, PROFILE-R2-FIRST_SCHOOL_PORTAL_V1.md; [74] scripts/ci-local-gates.sh:2289; [82] :2295
- evidence: PROFILE-R1 receipt line 3: 'Status: SIGNED: PROFILE-R1 APPROVED'. PROFILE-R2 receipt line 3: 'Status: DRAFT — NOT SIGNED'; it must be signed by the owner's registered signing key.
- next: Missing: the owner's signed commit on PROFILE-R2 (needs a signature, so an agent cannot produce it).

## B10: Data-protection pack: DPA template, sub-processor list, 72-hour breach runbook, backup retention for children's data, registrations per tenant country

- status: NEEDS_TARGET
- gate: NONE
- evidence: Present: docs/legal/DATA_PROCESSING_ADDENDUM.md (DPA), docs/legal/CHILD_DATA_GUIDANCE.md, docs/legal/PRIVACY_POLICY.md. docs/ops/LAUNCH_PACKET.md mentions a 72-hour figure. No sub-processor list, no breach runbook under docs/ops/RUNBOOKS (only COMMUNICATION_OUTBOX, DATABASE_DOWN, FILE_BUCKET_PROVISIONING, MPESA_ALLOWLIST_ROTATION), no backup retention schedule for children's data, no per-country registrations found.
- next: Missing: sub-processor list, 72-hour breach runbook, backup retention schedule, per-country registration record. An agent can draft the first three from the repo; registrations and legal sign-off need the owner/counsel.

## C1: Android crash rate <= 1.09% overall, <= 8% per model

- status: NEEDS_TARGET
- gate: None
- evidence: No Play Console or crash-reporting export under docs/ops or docs/deployment. Native profile is disabled (adr-012 evidence).
- next: Production only: needs the live release and a 28-day window. Needs a published Android build and Play Vitals. Agent cannot produce it.

## C2: Android ANR rate <= 0.47% overall, <= 8% per model

- status: NEEDS_TARGET
- gate: None
- evidence: Same as C1; no ANR data. (C2b memory/bitmap is tracked-only.)
- next: Production only: needs the live release and a 28-day window. Needs Play Vitals.

## C3: Field Core Web Vitals p75: LCP <= 2.5 s, INP <= 200 ms, CLS <= 0.1

- status: NEEDS_TARGET
- gate: None
- evidence: No field-data export found; docs/ops/MONITORING.md names LCP only.
- next: Production only: needs the live release and a 28-day window. Needs real-user data from production.

## C4: Per-journey SLO 99.5% (99.9% with a second node); spent budget halts releases

- status: NEEDS_TARGET
- gate: None
- evidence: No error-budget or SLO document found (grep 'error budget' in docs/ops, docs/deployment, docs/operations: no hit).
- next: Production only: needs the live release and a 28-day window. An agent can draft the SLO document and the halt rule; the 28-day measure needs production.

## C5: DORA: five metrics tracked; change-failure rate <= 5%

- status: NEEDS_TARGET
- gate: None
- evidence: No DORA tracking file found in docs/ops, docs/deployment, docs/operations.
- next: Production only: needs the live release and a 28-day window. Needs deploy history from production.

## C6: Zero Sev-1; every Sev-2 has a ledger entry with a regression test

- status: NEEDS_TARGET
- gate: None
- evidence: docs/incident-response.md exists; no 28-day incident record.
- next: Production only: needs the live release and a 28-day window. Needs production operation.

## C7: Unknown-unknown intake: disclosure mailbox, scheduled fuzzing, canary rollout, reclamation/quota alarms

- status: NEEDS_TARGET
- gate: None
- evidence: Present: apps/portal/public/.well-known/security.txt. Not found: scheduled fuzzing (grep 'fuzz' in docs/ops, docs/security, .github, scripts hits only scripts/masterpiece/campaign/*.json), a canary rollout record, quota alarms.
- next: Production only: needs the live release and a 28-day window. An agent can add the fuzz schedule and alarms locally; the canary needs a live native release.

## Counts
- Tier A: {'MET': 6, 'NOT_MET': 4, 'NO_GATE': 3}
- Tier B: {'NEEDS_TARGET': 9, 'MET': 1}
- Tier C: {'NEEDS_TARGET': 7}

## Five largest pieces of remaining work
1. Tier C (C1-C7): a 28-day production observation window on a released build; nothing can be produced before release.
2. Tier B evidence needing a person or device: B3 manual WCAG pass, B6 low-end device measurement, B9 owner signature on PROFILE-R2, B5 real off-platform restore drill.
3. Tier B documents and runs an agent can produce locally: B1 (15 failed + 5 not run in run 5b), B2 Lighthouse numbers, B4 ASVS matrix, B8 header capture, B10 pack drafts.
4. A5 mutation gate (new tool, backend allowlist, ratchet, receipt field, clause) plus A9 wire-contract round trip and A13 skip ratchet (two more new gates, each needing a clause).
5. Re-measuring and repairing the Tier A failures: A2 canonical backend receipt (stale; plus 46/47 wiring), A7 [41] GRAPH-RUNTIME failure (13559 s), A8 [27]/[56], A10 [66] unmeasured.
