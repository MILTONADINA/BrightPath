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

Round 4 (CTO 10:20 capability correction; remaining rows FR-007, FR-009, FR-011, US-63.1, US-63.2):
- FR-011 (capabilities): DONE for the feature-63 routes. The vocabulary is one new file,
  backend/src/common/capabilities/lms-analytics-recognition.capabilities.ts (13 ids; award,
  approve and author are separate). AnalyticsCapabilityGuard replaces RolesGuard and every
  @Roles array on the 12 routes (indicators, contests, support cues, collection policy,
  recognition definitions/awards/corrections/audience). Grants come from
  AnalyticsCapabilityGrantSource; the bound default grants nothing, so each route refuses with
  CAPABILITY.NOT_GRANTED until a grant source exists (OWNER-GRANT-001). Audience reads split
  read (school leaf), read_assigned (needs a current class assignment) and read_own, each with its
  own school scope so one grant never widens another. The cue and contest stores now decide
  "reviewer for this school" by capability too (no user_roles lookup). Spec:
  fr-011-capability-grants.spec.ts (10 tests) and fr-005-reviewer-capability.spec.ts (6 tests).
- FR-007: DONE for the three named outputs. Portal now renders the students-at-risk route as
  review cues: ReviewCuesCard (was StudentAtRiskCard), AttendanceAlertsCard, AcademicAnalytics,
  AdvancedAnalyticsDashboard show "Suggested - needs review", reasons and limits, no score or
  level. The "At-Risk Students" tab of PredictiveAnalytics is replaced by SupportCuesTab
  ("Support cues - need your review", Confirm / Dismiss / Need more info, banner, online-only,
  denied state), backed by GET /analytics/support-cues/review-queue and POST .../review.
  Nothing in the backend creates risk_alerts any more (only updateMany on legacy rows);
  migration 20261110093120 copies legacy rows to SUGGESTED cues.
  Open: GET /analytics/risk/alerts still lists legacy rows with `severity`, and the portal
  alerts tab shows it; see open question 3.
- FR-009: DONE. fr-009-publication-endpoint.spec.ts runs POST /recognition/awards through the real
  controller, service and Prisma store: CONSENT_STALE (409), DEFINITION_NOT_APPROVED (422),
  self-approval, missing definition, five ranking kinds (RANKING_FORBIDDEN) and the legacy
  is_public body flag (400) all write no award.
- US-63.1: DONE. Gap fixed: no route parameter existed through which a quality field could be
  requested, so "refused and counted as a denied field" was unprovable. The indicator route takes
  an optional `fields` list; assertIndicatorQuery refuses non-allowlisted fields (422
  ANALYTICS.FIELD.DENIED) before any read and counts them (analytics_field_denied, surface
  participation.indicators.request). openapi.json and the Dart analytics_api regenerated
  (check-openapi-freshness: PASS). Spec: us-63-1-quality-field-request.spec.ts.
- US-63.2: DONE for the backend cue flow and the portal review tab. See open questions 1, 2.
- US-63.3: no code change this round. Approved/accessible/correctable recognition is covered by
  us-63-3-recognition-acceptance.spec.ts plus FR-009/FR-010 above. Learner-facing recognition
  (alt-text tile) is P3 (LB-08) and stays out; StudentRankingCard is grade ranking, outside the
  recognition leaderboard rule (CTO 10:12 ruling for FR-002).

Open questions (round 4):
1. The review queue rows ({cueId, state, reasonCodes, sources, missingSources, limits}) carry no
   learner id, so the portal tab cannot say whom a cue is about. Spec line 143 lists the same row
   shape. Add studentId to the row?
2. The spec lists the review body as { intent_id, outcome, note }; the DTO takes only outcome
   (the 409 state check makes a replay harmless). Add intent_id and note?
3. Should GET /analytics/risk/alerts (legacy rows with severity) be relabelled as cues or removed
   under migration step 4/5? Not a named FR-007 output, so it was left.
4. "Approved cue policy" (US-63.2 given) has no model other than the collection policy; cue
   generation runs from a stored value, which exists only under an ACTIVE collection policy.

Round 5 (CTO review of unwired exports):
- participation-indicator-query.helper:INDICATOR_REQUEST_SURFACE: it was exported but only used
  inside its own file; the real caller path is assertIndicatorQuery <- ParticipationIndicatorsService
  .readClassIndicators <- ParticipationIndicatorsController (`fields` query param), proven by
  us-63-1-quality-field-request.spec.ts, which asserts the surface by value. The export is removed
  (the spec does not import it).
- recognition-audience-prisma.store.ts: the definitions findMany had no `take`, so the
  unbounded-queries gate failed; it now takes at most the number of award ids on the page.

Round 6 (remaining gaps for FR-003, FR-005, FR-007, US-63.1, US-63.2, US-63.3; code only, no tests run):
- FR-005 / US-63.2 (commit 92864b1b8): ReviewSupportCueDto now takes { intent_id (UUID), outcome,
  note (optional, <= 2000) }. New append-only table support_cue_reviews (migration
  20261112062824_63_support_cue_reviews.sql, RLS on, deny-direct policy, unique (tenant_id, intent_id),
  composite cue FK) stores the note with the review (NEEDS_INFO records the request). The review row
  and the support_cue.reviewed audit row (changes now carry outcome, intent_id, note) commit in the
  same transaction as the state change. Replay: same intent + same body by the same reviewer returns
  the first result and writes nothing; same intent with another body or reviewer -> 409
  IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST; a unique-intent race rolls back and replays the
  winner. Store types moved to support-cue-store.helper.ts and intent logic to
  support-cue-review-intent.helper.ts (service 189 lines). Spec: fr-005-review-intent-note.spec.ts.
- FR-005: GET /analytics/support-cues (spec path) added next to /review-queue; both use
  readSupportCueReviewQueue (support-cues-review-queue.helper.ts): same capability, school scope check
  and page <= 100. Row shape unchanged (no studentId). Controller 129 lines. Response DTOs
  LmsAnalyticsSupportCueQueuePageDto / LmsAnalyticsSupportCueReviewResultDto. Spec:
  fr-005-support-cues-spec-path.spec.ts. Portal client now calls GET /analytics/support-cues and sends
  { intent_id, outcome } with the same Idempotency-Key.
- FR-003 (commit 7cac14780): POST /analytics/participation/indicators/:valueId/contests
  (ParticipationIndicatorContestsController, ParseUUIDPipe, body LmsAnalyticsIndicatorContestDto
  { intent_id, reason }, 201 LmsAnalyticsContestCreatedDto) delegates to ParticipationContestsService
  through participation-contest-raise.helper.ts, which the existing /contests route now uses too.
  Spec: fr-003-contest-spec-path.spec.ts.
- FR-007 backend (commit 253eb5f1d): GET /analytics/risk/alerts rows are { alertId, studentId, state,
  reasonCodes, limits, reviewRequired: true, createdAt } (legacy-risk-alert-cue.helper.ts); flags map
  to SUGGESTED / UNDER_REVIEW / DISMISSED, never CONFIRMED_BY_HUMAN; severity filter removed from
  RiskAlertsQueryDto (optional `state` filter added, legacy `status` kept); page passes
  assertAnalyticsResponseShape; keyset paging and tenant/school predicates kept; the learner-name
  lookup is gone. Existing specs analytics-risk.service/controller/alerts-page updated to the new
  shape. Orphan apps/portal/src/pages/analytics/StudentRiskCard.tsx and its only importer (its own
  test) deleted. Spec: fr-007-risk-alerts-relabel.spec.ts.
- FR-007 portal (commit afc7e9d65): RiskAlertCuesList.tsx renders the alerts tab and the overview card
  as "Suggested - needs review" with reasons, limits and a "cues are not decisions" banner; no severity
  badge. RiskAlert client type and filters follow the new row (state, not severity). Test:
  tests/pages/analytics/fr-007-alerts-review-cues.test.tsx.
- US-63.1 portal (commit e46398f2e): pages/lms/ParticipationPanel.tsx (+ popover and contest dialog
  files) mounted on /lms/assignments (AssignmentsDashboard). Client lib/api/analytics/participation.ts.
  Test: tests/pages/lms/us-63-1-participation-panel.test.tsx.
- US-63.3 portal (commit 449a7660c): components/recognition/RecognitionBadgeTile.tsx,
  RecognitionHistory.tsx, StudentRecognitionSection.tsx on the staff StudentDetails Academics tab;
  client lib/api/recognition.ts. Staff only; learner/guardian recognition stays P3 (LB-08). Test:
  tests/components/recognition/us-63-3-recognition-tile.test.tsx.
- Type check: backend `npx tsc --noEmit` filtered to branch files: 0 errors; touched backend specs
  type-checked with a temporary config: 0 errors. Portal files were not type-checked this round.
- NOT done (worker rules forbid swagger export): backend/openapi.json and packages/dart-sdk are NOT
  regenerated for the new routes/DTOs, so the openapi-freshness gate will fail until the CTO runs
  swagger:export (placeholder env from scripts/check-openapi-freshness.mjs) and
  packages/dart-sdk/tool/regenerate_contract_apis.sh --write.

Open questions (round 6):
1. FR-005: review-queue rows still carry no studentId (round 4 question 1 stands). They keep
   missingSources although the spec API table lists { cueId, state, reasonCodes, sources, limits },
   because US-63.2 requires the missing source to be shown. Confirm.
2. FR-005: the reviewer note is copied into audit_logs.changes as instructed; notes can hold personal
   data. Retention/redaction rule for the note?
3. FR-007: the portal "Start review" action still calls the legacy acknowledge route (hook does a
   client-side requirePermission + logAuditEvent). Retire legacy alert actions in favour of real
   support cues (migration 20261110093120 already copies them)?
4. FR-007: PredictiveAnalytics still shows the gated risk-distribution cards (Critical/High Risk from
   risk scores, RISK_ANALYTICS_AVAILABLE=false), and the unrouted PredictiveAnalyticsDashboard.tsx
   still renders alert severity. Remove both?
5. FR-007: the deleted StudentRiskCard.tsx path is still listed in docs/product/PRODUCT_DEVELOPMENT_TASKS.json,
   docs/product/PRODUCT_TASK_BOUNDARIES.json and scripts/masterpiece/dead_candidates.json (governed files,
   not edited here).
6. US-63.1: no endpoint lists approved indicator definitions or the teacher's class sections in the id
   space the indicator route expects (class_sections.id), so the panel takes both ids as text inputs.
   The spec query lists classId/from/to/limit/cursor; the backend also requires definitionId.
7. US-63.1: indicator rows carry studentId only, so the panel shows the learner id, not a name.
8. US-63.3: audience rows carry no criterion description (recognition_definitions.criteria is opaque
   JSON); the tile says "Criterion description not provided". Add a reviewed description field?
9. US-63.3: the correction history is built only from awards on the loaded page; there is no route for
   one award's full version chain.

Round 6 follow-up (commit fe7a50318):
- FR-005: one instant (the controller's `now`) stamps support_cues.reviewed_at, the
  support_cue_reviews row and the response, so a replay returns the first reviewedAt. An intent
  already used in another school of the tenant (unique key is per tenant) answers 409
  IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST instead of a 500.
- FR-007: the portal alerts tab no longer offers "Start review" (the spec names no action for legacy
  alert cues; deny by default). Open question 3 above now reads: should legacy alert cues get any
  review action, or be retired in favour of real support cues? An alert-read failure is shown inside
  the alert cards only. Each cue shows its learner id.
- US-63.2: tests/pages/analytics/us-63-2-support-cues-client.test.ts covers the spec GET path and the
  review body/Idempotency-Key. tests/hooks/useRiskAnalytics.test.ts and tests/lib/analytics-api.test.ts
  moved to the cue alert shape.
- Further open items: the migration file uses the brief's `<UTC>_63_<name>.sql` form
  (20261112062824_63_support_cue_reviews.sql), unlike the round 1-5 files; portal files were not
  type-checked this round.
