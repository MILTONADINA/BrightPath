# Feature 63 (LMS analytics and recognition): per-row spec results on HEAD

Recorded by the round that added audience cursor paging (FR-011). Each row lists
the spec files named for it and the result of running them on HEAD in that
round. "PASS" means the named spec files passed in that run. It does not mean
the row's acceptance text was re-audited line by line.

Commands run:
- backend: npx jest --maxWorkers=3 <23 row spec files> -> Test Suites: 23 passed, 23 total; Tests: 140 passed, 140 total
- backend: npx jest --maxWorkers=3 src/analytics/fr-011-recognition-audience.spec.ts -> Tests: 9 passed, 9 total
- portal: npx vitest run src/tests/security/lms-analytics-offline-fr-012.test.ts --maxWorkers=3 -> Tests 3 passed (3)

| Row | Spec files (on HEAD) | Result | Notes |
|---|---|---|---|
| FR-012 | apps/portal/src/tests/security/lms-analytics-offline-fr-012.test.ts | PASS (3/3) | Analytics projections online-only; product analytics off |
| FR-002 | fr-002-response-shape.spec.ts | PASS | Response-shape guard |
| FR-004 | fr-004-collection-withdrawal.spec.ts, fr-004-field-allowlist.spec.ts | PASS | Withdrawal purge runs in commitVersion transaction via planWithdrawalPurge |
| FR-006 | fr-006-no-automatic-decision.spec.ts | PASS | |
| FR-010 | fr-010-award-corrections.spec.ts, fr-010-correction-endpoint.spec.ts | PASS | |
| FR-001 | fr-001-participation-indicators.spec.ts | PASS | |
| FR-003 | fr-003-participation-contests.spec.ts, fr-003-learner-contest.spec.ts | PASS | |
| FR-005 | fr-005-support-cues.spec.ts, fr-005-cue-generation.spec.ts | PASS | |
| FR-007 | fr-007-legacy-risk-relabel.spec.ts | PASS | |
| FR-008 | fr-008-recognition-definitions.spec.ts | PASS | |
| FR-009 | fr-009-recognition-publication.spec.ts | PASS | |
| FR-011 | fr-011-recognition-audience.spec.ts, fr-011-recognition-award-endpoint.spec.ts, fr-011-recognition-contract.spec.ts, fr-011-recognition-definition-endpoint.spec.ts | PASS | Audience cursor paging (max 100, opaque, tenant+school bound) added this round |
| US-63.1 | us-63-1-participation-indicators.spec.ts | PASS | |
| US-63.2 | us-63-2-support-cues.spec.ts | PASS | |
| US-63.3 | us-63-3-recognition-acceptance.spec.ts | PASS | |

Shared specs (not row-named): graph-lms-analytics-recognition-policy-helper.spec.ts
(in src/common, kept there pending a graph trace check), feature-63-export-wiring.spec.ts,
recognition-awards.service.spec.ts: all PASS in the same run.

Re-audit round (acceptance text checked against tests, smallest rows first):
- FR-012: DONE. Acceptance (online-only projections, no device cache, PostHog off)
  is covered by lms-analytics-offline-fr-012.test.ts: 3 passed (3).
- FR-004: DONE. WITHDRAWAL_PROJECTION_ACTIONS is no longer exported (no spec
  imports it); the five-step DELETE/RECONCILE plan is reached through
  AnalyticsCollectionPolicyService.withdraw and asserted in
  fr-004-collection-withdrawal.spec.ts ("plans DELETE for copies..."). Jest:
  2 suites, 11 tests passed (with fr-004-field-allowlist.spec.ts).
- FR-002: PARTIAL. Forbidden-field guard and legacy riskScore/riskLevel refusal
  are tested (fr-002-response-shape.spec.ts). Open: portal StudentRankingCard
  ranks students from grade aggregates (advanced-analytics-overview.helper.ts:180).
  FR-002 targets quality/rank derived from message or activity volume, so grade
  ranking may be out of scope; needs an owner/spec ruling before changing it.

Re-audit round 2 (CTO 10:07 and 10:12; acceptance text checked against tests):
- FR-002: DONE (CTO ruling 10:12). FR-002 covers values derived from message
  quantity, message content or activity volume. A grade-based ranking is not
  derived from those, so the portal StudentRankingCard (advanced-analytics-overview.helper.ts:180)
  is out of FR-002 scope and is left unchanged. Forbidden-field guard
  (fr-002-response-shape.spec.ts) is called at the response boundary by
  advanced-analytics.controller.ts and analytics-risk.controller.ts.
  Jest (5 suites, run in this round with FR-006, FR-010, FR-001):
  "Tests:       34 passed, 34 total"
- FR-006: DONE. evaluateEngagementUse is called by the legacy projection
  (legacy-risk-cue.helper.ts:46); the only automatic output is a SUGGESTED cue;
  AT_RISK/SUSPENSION/GRADE/PLACEMENT/REFERRAL/FEE/notification uses are denied
  (fr-006-no-automatic-decision.spec.ts). Jest: same 34-test run above.
- FR-010: DONE. Append-only is enforced in the DB by the recognition_append_only_guard
  trigger (migration 20261110085400), proven by
  supabase/migrations/tests/lms_analytics_recognition_projections.test.mjs (FR-010 test,
  UPDATE/DELETE rejected). Service + correction route + audience history are in
  fr-010-award-corrections.spec.ts and fr-010-correction-endpoint.spec.ts. Jest: same 34-test run.
- FR-001: DONE. Values carry definition id, version, window and completeness; NO_DATA
  is null, not zero; no rank field; the route is tenant+class predicated
  (fr-001-participation-indicators.spec.ts). Release gate: the route is refused by the
  global ReleaseAdmissionGuard (APP_GUARD, app.module) in deployed/production runtimes
  and when NODE_ENV is unset. ReleaseOperationDisabledGuard does not exist on this
  branch or on origin/dev, so the existing release gate is the control
  (fr-001-release-gate.spec.ts). Jest: "Tests:       3 passed, 3 total".

Round 3 (CTO 2026-11-10; merge with origin/dev, then the next four rows smallest first):
- Merge: origin/dev merged into the branch (commit e46a75836). The two Dart SDK
  conflicts were resolved by regenerating with the repo's own script,
  packages/dart-sdk/tool/regenerate_contract_apis.sh --write (pinned OpenAPI
  Generator 7.20.0), not by hand-merging generated files. backend/openapi.json
  was regenerated with swagger:export using the placeholder env from
  scripts/check-openapi-freshness.mjs; it matched the merged file.
- FR-003: DONE. Gap: the contest insert and the reviewer outcome wrote no audit
  row, but features/feature-63 lines 191 and 428 require it atomically. Fixed in
  participation-contest-prisma.store.ts (commit 2effc4e0d). Spec:
  fr-003-contest-audit.spec.ts.
- FR-005: DONE. Gap: a human review (CONFIRM, DISMISS, NEEDS_INFO) wrote no
  support_cue.reviewed audit row. Fixed in support-cues-prisma.store.ts (commit
  928eef51e). Spec: fr-005-review-audit.spec.ts. A contest reopen has no human
  reviewer and writes no reviewed row.
- FR-007: PARTIAL. Backend: the students-at-risk and calculate routes return the
  review-cue projection (advanced-analytics.controller.ts:66-85,
  analytics-risk.controller.ts:79,95; no riskScore/riskLevel). Open: the portal
  still uses the legacy shape. apps/portal/src/types/analytics.ts:60-71
  StudentAtRisk has riskScore/riskLevel, and StudentAtRiskCard.tsx:95-96 renders
  student.riskLevel, which the API no longer returns. The card and
  AtRiskStudentsTab still say "At Risk". Relabelling the portal is not done.
- FR-008: DONE for the definition approval path. Gap: approval audit action was
  recognition.definition.approve, but line 191 names
  recognition.definition.approved. Renamed (commit 340d80558). Spec:
  fr-008-approval-audit.spec.ts. See open question on legacy is_public.
- FR-009, FR-011, US-63.1, US-63.2, US-63.3: not re-audited in this round (next
  rows in list order). Their named specs still pass on HEAD (see below).

Round 3 re-run on HEAD (after the merge and the fixes above):
- backend, all row specs (fr-0*.spec.ts, fr-011-*.spec.ts, us-63-*.spec.ts, the
  shared specs), run with npx jest --maxWorkers=3:
  "Test Suites: 28 passed, 28 total" / "Tests:       163 passed, 163 total"
- portal FR-012: npx vitest run src/tests/security/lms-analytics-offline-fr-012.test.ts
  --maxWorkers=3 -> " Tests  3 passed (3)". --minWorkers is rejected by this
  vitest build (CACError: Unknown option `--minWorkers`), so it was not used.

Open items:
- The row specs are not evidence that the full canonical verification passes; that
  is the CTO milestone run.
- graph-lms-analytics-recognition-policy-helper.spec.ts still lives in src/common.
  It tests analytics helpers; moving it changes its graph trace path, which I have
  not verified.
- Guardian/learner consent for recognition publication stays denied (CONSENT_STALE)
  until P3 (LB-08), per CTO 09:45.
