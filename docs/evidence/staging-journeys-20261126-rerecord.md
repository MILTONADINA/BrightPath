# Local staging journeys re-recorded on dev d069a2e2a2 (2026-11-26)

Local Docker staging only (compose project `bp-v1-20261120`), synthetic seed only. No hosted Supabase, Vercel or
provider was touched. This is local journey evidence. It does not show release readiness or anything live.

## Staging commit and rebuild

- Staging tree `~/Projects/BrightPath-runtime/work/staging-20261123` was fast-forwarded from `d61d06ebcc` to
  `d069a2e2a27d89b570dc9482bc91cfb838882ebc` (`git merge --ff-only d069a2e2a2`). That was the only git change.
- New migrations: none. `git diff --name-only d61d06ebcc..d069a2e2a2 -- supabase/migrations` printed nothing
  (count 0), so no migration was applied.
- Backend: `docker compose $BP_COMPOSE_FILES up -d --build backend` exited 0. After it,
  `bp-v1-20261120-backend-1` showed `Up 51 seconds (healthy)`.
- Seed resume: `BP_SEED_RESUME=grants E2E_SIGN_SYNTHETIC_ASSESSMENT_POLICY=true node seed/e2e-principals.mjs` exited
  0. Every grant, policy, invoice and relationship was already live and was skipped. `e2e-fixtures.local.env` was
  rewritten.
- Health: `GET https://bp-staging.localhost:18443/api/v1/health` with `staging/certs/ca.pem` answered 200.
- `docker-compose.release-local.yml` was neither edited nor committed.

Runner: `~/Library/Application Support/BrightPath/tools/workers/run-listA-dev.sh <spec>`, one spec file at a time,
one Playwright worker. Logs are under `~/Projects/BrightPath-runtime/evidence/listA-20261123/`.

Environment note: the runner does not export `COMPOSE_PROJECT_NAME`. Without it, `list-p3-bff.ts:146`
(`docker compose ps -q backend` in `deploy/selfhost`) cannot find the backend container. After the first recovery
run hit this, every later run had `COMPOSE_PROJECT_NAME=bp-v1-20261120` exported. The runner passes the shell
environment through to the portal build. `PORTAL_BUILD_MODE=test` and `VITE_COMMS_VERSIONS_ENABLED=true` reached
the build where they were set: the communication run mounted the compose region, and the assertion "the portal
build must set VITE_COMMS_VERSIONS_ENABLED=true" passed before the failure at line 71.

## Regression

`e2e/list-a-academic.spec.ts`: 5 of 5 passed (`run-215232.log`, "5 passed (2.3m)"). Same as earlier today, no
regression. One earlier attempt (`run-214530.log`) was cut off by a tool timeout while its tests were running. It has
no result and is not counted.

## Results table (final run per file; reruns noted)

| Spec file | Run log | Passed | Failed | Skipped | Did not run |
|---|---|---|---|---|---|
| e2e/list-a-academic.spec.ts | run-215232.log | 5 | 0 | 0 | 0 |
| e2e/list-a-recovery-acceptance.spec.ts | run-220951.log (first: run-220144.log, env) | 0 | 1 | 0 | 2 |
| e2e/list-p3-guardian.spec.ts (PORTAL_BUILD_MODE=test) | run-222458.log | 8 | 0 | 0 | 0 |
| e2e/full-admissions-academics.spec.ts | run-223109.log | 6 | 1 | 0 | 0 |
| e2e/full-school-ops-a.spec.ts | run-223722.log | 3 | 0 | 5 | 0 |
| e2e/full-school-ops-b.spec.ts | run-224254.log | 0 | 3 | 0 | 0 |
| e2e/full-communication.spec.ts (VITE_COMMS_VERSIONS_ENABLED=true) | run-225746.log (first: run-224745.log) | 8 | 2 | 0 | 1 |
| e2e/full-hr.spec.ts | run-233014.log (first: run-231029.log, sign-in budget) | 6 | 3 | 0 | 0 |
| e2e/full-lms.spec.ts (PORTAL_BUILD_MODE=test) | run-234109.log | 12 | 0 | 0 | 0 |
| e2e/full-commercial-platform.spec.ts | run-234620.log | 9 | 2 | 0 | 0 |
| e2e/full-tertiary-tvet.spec.ts | run-235608.log | 0 | 0 | 0 | 0 (not declared) |

Several files also print `NOT VERIFIED: ... was not declared` journeys. Those registered no test and are listed
under "Could not be run".

## Passing tests

Kinds:
- POSITIVE: the test proves a success path or read-back.
- DENY-PROPERTY: the requirement is itself a refusal or non-disclosure property, and the test proves it.
- NOT_PROVEN: the title says NOT_PROVEN, so the test proves only a refusal or fail-closed path.
- SMOKE: the screen opens; the title says it proves no requirement row.

### e2e/list-a-academic.spec.ts (run-215232.log)
- POSITIVE: BP-ACADEMIC-CALENDAR-001: the administrator drafts one term for the seeded academic year, publishes the draft after confirming, and after a reload the version reads Published (in force)
- NOT_PROVEN: NOT_PROVEN: BP-ACADEMIC-LEVEL-001 (release admission off: locale-policy-operations.catalogue.ts admits no LOCALE_LEVEL_STRUCTURE_* operation, every call answers 404 RELEASE.OPERATION.DISABLED). Proven here only: the administrator reaches the level structure screen and it shows that disabled state
- NOT_PROVEN: NOT_PROVEN: BP-ACADEMIC-SUBJECT-001 (release admission off: locale-policy-operations.catalogue.ts admits no LOCALE_SUBJECT_* operation, every call answers 404 RELEASE.OPERATION.DISABLED). Proven here only: the administrator reaches the subjects screen and it shows that disabled state
- NOT_PROVEN by title, but the body is a positive journey: NOT_PROVEN: BP-ACADEMIC-COHORT-001 on the synthetic seed (ACADEMIC_INSTITUTION_MODEL_UNAVAILABLE: the seeded tenant type is not a school institution level (synthetic-seed.sql writes tenants.type = standalone); it also needs the published calendar). Journey: the administrator publishes a cohort at grade level G7 with capacity 30 in the published calendar version, and after a reload it is listed as version 1
- NOT_PROVEN by title, but the body is a positive journey: NOT_PROVEN: BP-ACADEMIC-ASSIGNMENT-001 on the synthetic seed (it needs the published cohort, blocked by ACADEMIC_INSTITUTION_MODEL_UNAVAILABLE: the seeded tenant type is not a school institution level (synthetic-seed.sql writes tenants.type = standalone)). Journey: the administrator assigns the seeded teacher to a subject of that cohort from today, open-ended, and after a reload the assignment is listed as version 1

The last two tests (list-a-academic.spec.ts:171 and :197) do not use test.fail and do not stop at a refusal. They
assert the success notice ("Cohort ... published as version 1." / "Assignment for ... saved as version 1") and the
read-back after a reload, and they passed. Their titles still say NOT_PROVEN, so whether they count for the
requirement is the owner's decision. This run does not settle it.

### e2e/list-p3-guardian.spec.ts (run-222458.log)
- POSITIVE: P3 G-04/G-06 (BP-GUARDIAN-LINK-001): the guardian signs in and sees only their live learner
- POSITIVE: P3 G-05 (PR #717): the live guardian relationship opens every learner-scoped disclosure path; the legacy link is also present
- POSITIVE: P3 G-04 revoke: the guardian loses the learner immediately after staff revoke the relationship
- DENY-PROPERTY: P3 G-05 (PR #717, R6, R12): after the revoke the surviving legacy link never re-admits the learner on any disclosure path
- NOT_PROVEN: NOT_PROVEN: P3 G-09 (PR #717) the consent representative check after revoke - consent.scoped.* is granted to nobody (Q-09) and the age basis is UNKNOWN (Q-01), so the browser cannot reach that check; only the legacy consent reads are observed
- POSITIVE: P3 P-02: a non-guardian payer sees only delegated invoices
- POSITIVE: P3 S-01/S-02 (PR #736): the synthetic learner signs in and sees only their own record
- DENY-PROPERTY: P3 S-02 / Q-06 (feature-01 FR-014, R17): the learner's own grades stay hidden

### e2e/full-admissions-academics.spec.ts (run-223109.log)
- DENY-PROPERTY: BP-ADMISSION-DECIDE-001 deny-by-default (OWNER-GRANT-001 undecided, no /admissions route in the administrator allowlist): the administrator never reaches the applications queue or the lead inbox
- DENY-PROPERTY: BP-EXPORT-001 deny-by-default (no V1 profile enables exports, OWNER-EXPORT-001): /exports is absent from the build, so the administrator gets the not-found page and never the exports screen
- DENY-PROPERTY: BP-TRANSCRIPT-001 deny-by-default (the profile collects no transcripts): the administrator never reaches the transcript request queue
- DENY-PROPERTY: BP-TIMETABLE-VIEW-001 list B gate: the administrator reaches the timetable page and it says "Not available in this release." with no authoring tab
- NOT_PROVEN: NOT_PROVEN: BP-APPLICATION-REVIEW-001 (OWNER-GRANT-001 undecided: no role holds the review capability, and /admissions is not admitted in FIRST_SCHOOL_PORTAL_V1). Proven here only the fail-closed behaviour: the administrator never reaches the review screen, sees no "Record review" control or "Review recorded." notice, and sends no admissions write
- NOT_PROVEN: NOT_PROVEN: BP-ADMISSION-DECIDE-001 (same blockers; the decision capability is separate from review and no role holds it). Proven here only the fail-closed behaviour: the administrator never reaches the decision screen, sees no "Record decision" control or "Decision N recorded" notice, and sends no admissions write

### e2e/full-school-ops-a.spec.ts (run-223722.log)
- DENY-PROPERTY: FR-001 FR-002 BP-CLINICAL-CARE-BOUNDARY-001: GET /students/:id exposes no diagnosis, medication or clinical field
- DENY-PROPERTY: FR-001 FR-009 BP-BOARDING-CUSTODY-001: the dashboard carries no welfare, health, conduct or counselling field
- NOT_PROVEN: NOT_PROVEN: BP-BOARDING-CUSTODY-001 dormitory dashboard screen content (FR-010: no boarding operation is in FIRST_SCHOOL_PORTAL_V1, so no role route allowlist or grant binding owns /boarding and the screen has no reachable success path). Proven here only the fail-closed path a user takes: the boarding overv... (title truncated in the list reporter at full-school-ops-a.spec.ts:220)
- Skipped (5, all NOT_PROVEN in their titles): BP-BOARDING-PLACE-001, BP-BOARDING-OCCUPANCY-001, BP-BOARDING-ROLL-CALL-001, BP-BOARDING-LEAVE-APPROVE-001, BP-BOARDING-DEPART-001/HANDOVER-001/RETURN-001 (each title names the missing seed row or principal).

### e2e/full-communication.spec.ts (run-225746.log)
- DENY-PROPERTY: FR-024 (no BP id in the spec row): a teacher is refused report, block and preference reads without a grant (deny by default)
- DENY-PROPERTY: FR-024 (no BP id in the spec row): a teacher without a moderation grant sees no case list
- NOT_PROVEN: NOT_PROVEN: FR-007 BP-COMMS-MODERATE-001 FR-010 BP-COMMS-MODERATION-RESTRICT-001 (the grant source for triage, decide and restrict is undecided: OWNER-GRANT-001)
- DENY-PROPERTY: FR-024 (no BP id in the spec row): a guardian reaches no staff communication screen or moderation read
- NOT_PROVEN: NOT_PROVEN: FR-012 BP-COMMS-PREFERENCE-001 (setting a preference needs communication.preference.set; the grant source is undecided: OWNER-GRANT-001)
- NOT_PROVEN: NOT_PROVEN: FR-016 BP-COMMS-REPORT-001 FR-001 BP-COMMS-BLOCK-001 (report and block need seeded conversations, a message from another participant and a grant; none is decided)
- NOT_PROVEN: NOT_PROVEN: FR-003 BP-COMMS-EMERGENCY-001 (emergency stays unavailable until the profile proves authority, two-person confirmation and a rehearsed manual fallback; owner-gated)
- NOT_PROVEN: NOT_PROVEN: FR-013 BP-COMMS-PROVIDER-CHANNEL-001 FR-014 BP-COMMS-READ-ACK-001 (no provider is admitted in the first-school profile: OWNER-PROVIDER-001; accepted, pushed and read cannot be exercised)

### e2e/full-hr.spec.ts (run-233014.log)
- DENY-PROPERTY: BP-RECRUITMENT-REQUISITION-DENIED: the administrator is turned away from /portal/staff/recruitment/requisitions and the server refuses /recruitment/requisitions
- DENY-PROPERTY: BP-RECRUITMENT-INBOX-DENIED: the administrator is turned away from /portal/staff/recruitment/applications and the server refuses /recruitment/policies
- DENY-PROPERTY: BP-LEAVE-REQUEST-DENIED (my leave): the administrator is turned away from /hr/work-leave/leave and the server refuses /staff/leave/requests
- DENY-PROPERTY: BP-LEAVE-DECIDE-DENIED (queue): the administrator is turned away from /hr/work-leave/leave/queue and the server refuses /staff/leave/requests
- DENY-PROPERTY: BP-LEAVE-LEGACY-DENIED: the administrator is turned away from /hr/leave-requests and the server refuses /staff/leave/balance/00000000-0000-4000-8000-000000000000
- DENY-PROPERTY: BP-EMPLOYMENT-CONCERN-DENIED: the administrator is turned away from /employment/report-concern and the server refuses /staff/00000000-0000-4000-8000-000000000000/exits

### e2e/full-lms.spec.ts (run-234109.log)
- SMOKE: SMOKE (screen opens; proves no requirement row): the LMS dashboard opens and its New Assignment action leads to the creation form
- SMOKE: SMOKE (screen opens; proves no requirement row): the assignment list offers Create Assignment and opens the form
- SMOKE: SMOKE (screen opens; proves no requirement row): an empty assignment form is refused with required-field messages and stays on the form
- SMOKE: SMOKE (screen opens; proves no requirement row): the teacher course materials screen opens
- SMOKE: SMOKE (screen opens; proves no requirement row): the live lessons screen lists scheduled lessons and the schedule-for-a-class section
- SMOKE: SMOKE (screen opens; proves no requirement row): the teacher analytics screen opens
- SMOKE: SMOKE (screen opens; proves no requirement row): the teacher assessments screen opens
- NOT_PROVEN: NOT_PROVEN: BP-BLUEPRINT-0650-001 forums are granted to no role, so the teacher is turned away from /lms/forums (undecided: which role may open the forum list)
- NOT_PROVEN: NOT_PROVEN: BP-BLUEPRINT-0653-001 the publish screen /lms/assignments is granted to no role, so the teacher is turned away (undecided: which role publishes from it)
- NOT_PROVEN: NOT_PROVEN: BP-BLUEPRINT-0657-001 the quiz examiner key screen has no role grant (feature-71: deny by default)
- SMOKE: SMOKE (screen opens; proves no requirement row): the video provider approval screen opens and claims no active provider
- SMOKE: SMOKE (screen opens; proves no requirement row): the school administrator analytics screen opens

### e2e/full-commercial-platform.spec.ts (run-234620.log)
- NOT_PROVEN: NOT_PROVEN: OWNER-IDENTITY-001 self-service sign-up enablement is undecided; every sign-up URL is denied to /auth
- DENY-PROPERTY: feature 05 release-1 decision (OWNER-IDENTITY-001): the only account-creation path the sign-in page offers is invitation activation
- POSITIVE: feature 93 alias: /settings/billing forwards to subscription billing and keeps its query
- NOT_PROVEN: NOT_PROVEN: OWNER-FINANCE-001 which principal sees the tenant billing standing is undecided; no free plan is ever invented
- DENY-PROPERTY: feature 36 FR-009: a school administrator is refused the operator commercial offers read
- DENY-PROPERTY: feature 93 / ADR-006: a school administrator is turned away from every operator screen
- POSITIVE: platform operator reaches the tenant list, the entitlements console and the SaaS lifecycle console
- NOT_PROVEN: NOT_PROVEN: BP-BLUEPRINT-0685-001 which grants admit the alumni directory is undecided; no contact is published by default
- NOT_PROVEN: NOT_PROVEN: BP-BLUEPRINT-0710-FUND-ALLOCATE-001 the alumni contribution provider is undecided; no card entry is offered

## Failing tests

Classes: (a) product bug, (b) test bug (wrong selector, label, route or assumption), (c) environment or seed gap.

| Spec / test title | Class | One-line evidence |
|---|---|---|
| list-a-recovery-acceptance: BP-INVITATION-ISSUE-001 and BP-INVITATION-ACCEPT-001: an invited teacher opens the mailed setup link, sets a password, is accepted and lands signed in with the teacher role | (a) portal | Issuance passed (live region "Invitation recorded..."). The invitee's `/accept#t=...&purpose=setup` then forwards to `/identity/accept` (AcceptInvitation.tsx:15,48). That route sits in `identityRoutes` under the protected tree (shared.routes.operations.tsx:78, routes/index.tsx:85,113). `ProtectedRoute.tsx:121` sends the signed-out invitee to `/auth`, so `getByRole('heading', { name: 'Set your password and join' })` gets "element(s) not found" and the page snapshot shows "Welcome back". First run run-220144: (c) `Error: no backend container: compose service backend is not running` (no COMPOSE_PROJECT_NAME). |
| list-a-recovery-acceptance: NOT_PROVEN: OQ-96-MASK ... ; BP-IDENTITY-RECOVERY-001 ... | did not run | Same serial describe; not reached after the failure above. |
| full-admissions-academics: NOT_PROVEN: BP-REPORT-CARD-ISSUE-001 report cards are disabled in FIRST_SCHOOL_PORTAL_V1 but the legacy generator screen is mounted. Proven here only: asking for a seeded learner's report card hands the browser no file and shows no success notice | (c) staging release gate | `a disabled report card must not be issued` expected `>= 400`, received `200`. The backend log shows `ReleaseOperationGuard ... reason=UNLISTED_BINDING binding=GET /api/v1/report-cards/student/:studentId` followed by `statusCode":200`. The staging release gate only warns on unlisted bindings, and the legacy controller (report-cards.controller.ts:62) is role-gated only. Not proven here whether an enforcing runtime refuses it. If it does not, this is (a). |
| full-school-ops-b: BP-TRANSPORT-ROUTE-001: the administrator adds a route; it reads back in the route list and has no published version and no rider | (b) | `getByRole('heading', { name: /^transport management$/i })` not found. The administrator lands on "Admin Dashboard". docs/release/P7_ROUTE_ACCESS_FINDINGS.md: "(i) correct for the administrator: NOT_PROVEN, grant undecided", so the journey assumes access the spec does not grant. |
| full-school-ops-b: BP-BLUEPRINT-0761-001: stock advisories are read-only; the tab says nothing was ordered or charged and offers no order action | (b) | `getByRole('heading', { name: /^assets and stock$/i })` not found (redirected to "Admin Dashboard"). P7 findings for /admin/asset-journeys: "(i) correct: NOT_PROVEN, grants undecided". |
| full-school-ops-b: NOT_PROVEN: BP-ICT-SUPPORT-TICKET-001 on a profile that names a BP-ICT row (...). Proven here only: with the rows disabled the dashboard shows the denied state and offers no ticket action | (b) | `getByRole('heading', { name: /^ict support$/i })` not found. P7 findings for /it/dashboard: "(i) correct: the route is absent to every label", so the "ict-denied" state the test looks for is unreachable. |
| full-communication: FR-001 BP-ANNOUNCEMENT-001: the administrator publishes one ordinary announcement; the server holds version 1 | (b) | `getByRole('alert').filter({ hasText: 'Published as version 1.' })` not found. The page alert reads `Error code: RELEASE.OPERATION.DISABLED`. durable-process-release-comms.capabilities.ts:55-62 says "FIRST_SCHOOL_PORTAL_V1 keeps announcements disabled (LB-07-COMMS)" and the admitted set is empty, so the journey assumes a profile that admits it. Same in both runs. |
| full-communication: FR-001 BP-ANNOUNCEMENT-001: a correction appends version 2 and a withdrawal version 3; version 1 stays | did not run | Serial after the publish failure. |
| full-communication: FR-013 BP-MESSAGE-EDIT-001 FR-014 BP-MESSAGE-RETRACT-001: the author sees the original version and retracts; the server keeps both | (b) | Rerun run-225746: `getByRole('heading', { name: /announcements and messages/i })` not found. The teacher lands on "Teacher Dashboard", and the backend logs `route_access on /communication/announcement-versions`. Message edit/retract are also outside the admitted comms set (same file). First run: sign-in fixture timeout at auth.fixture.ts:88 (`locator('#email-login, input[name="email"]')`), rerun once. |
| full-hr: BP-PAYROLL-RUN-DENIED: ... and the server answers /payroll/runs with the disabled response | (a) backend | `GET /payroll/runs answered 403 payroll.capability_required`. feature-29 O-53-4 (DECIDED): "A compiled-but-unadmitted operation answers a byte-identical `404` with the registered code `RELEASE.OPERATION.DISABLED`". The portal half passed (disabled notice, no data). |
| full-hr: BP-PAYROLL-RUN-DENIED (run workspace): ... /payroll/runs/00000000-0000-4000-8000-000000000000 with the disabled response | (a) backend | `GET /payroll/runs/00000000-0000-4000-8000-000000000000 answered 403 payroll.capability_required` (same O-53-4 contradiction). |
| full-hr: BP-PAYROLL-PAYSLIP-DENIED: ... and the server answers /payroll/payslips with the disabled response | (a) backend | `GET /payroll/payslips answered 403 payroll.capability_required` (same O-53-4 contradiction). |
| full-commercial-platform: feature 36 FR-009: commercial offers read as unavailable or listed, never as an invented free plan | (b) | `the operator reads the offers` expected 200, received 403. The backend logs `RolesGuard ... "route":"GET /api/v1/platform/commercial-offers","reason":"ROLE_INSUFFICIENT"`. P7 findings: "(i) correct behaviour: NOT_PROVEN" (BP-SAAS-CATALOG-001 is List C). |
| full-commercial-platform: feature 44-50: staff reach the alumni manager and the alumni dashboard | (b), with a portal note | `getByRole('heading', { name: /alumni manager/i })` not found. The page stays on /alumni and shows "Failed to load". The backend logs `AlumniEventCapabilityGuard alumni event access denied: capability not granted` for `GET /api/v1/alumni/events`. The route table admits `admin`, but feature 50 keeps alumni outside the first-school profile, so the success assumption is wrong. Note: the refusal code is logged as `registry_unknown_code code=ALUMNI.EVENT.CAPABILITY_REQUIRED`, and the portal shows a generic load failure rather than a denied state. This answers P7 findings' open question: no `route_access` denial; the bounce is the server's events capability refusal. |

The first full-hr run (run-231029) had 6 more failures, the six DENY-PROPERTY tests listed above. They were all
sign-in budget failures: the page alert read "We could not sign you in with those details. Check them and try again,
or reset your password." and the test timed out at `signInMfaStep(page).waitFor`. After waiting out the 900-second
window, all six passed in run-233014.

## Could not be run, and why

- e2e/full-tertiary-tvet.spec.ts: not declared, as expected. No tertiary tenant is seeded. Log lines: `NOT VERIFIED:
  list A journey "tertiary and TVET" was not declared; missing: E2E_TERTIARY_TENANT` and `"TVET competency
  completion" ... missing: E2E_TERTIARY_TENANT, E2E_TERTIARY_LEARNER_ID, E2E_TVET_PROGRAMME_ID`, then
  `Error: No tests found.`
- Journeys needing the `student` principal were not declared: `missing: student credentials`. The runner does not
  export `E2E_STUDENT_EMAIL / E2E_STUDENT_PASSWORD`, and auth-principals.ts has no seed-file fallback for them. This
  covers full-school-ops-a (Feature 07 FR-009 clinical, Feature 10 FR-009 counselling, Feature 06 FR-009 boarding
  welfare audience) and full-lms ("P7 LMS learner journeys").
- full-school-ops-b journeys not declared for missing seed values: conduct cases (E2E_CONDUCT_INCIDENT_ID,
  E2E_CONDUCT_ALLEGATION_ID), conduct hearing (E2E_CONDUCT_HEARING_ID), library catalogue (E2E_LIBRARY_TITLE),
  library circulation desk (E2E_LIBRARY_COPY_IDENTIFIER, E2E_LIBRARY_BORROWER_ID), transport route publication
  (E2E_TRANSPORT_DRAFT_ROUTE_NAME), transport seat assignment/refusal (E2E_TRANSPORT_TRIP_PURPOSE,
  E2E_TRANSPORT_LEARNER_ADMISSION / E2E_TRANSPORT_NOCONSENT_ADMISSION), asset assignment (E2E_ASSET_NAME,
  E2E_ASSET_RECIPIENT_NAME), stock count (E2E_STOCK_ITEM_ID, E2E_STOCK_COUNTED_QUANTITY).
- full-hr journeys not declared: payroll approval separation of duties, recruitment requisition draft, employment
  concern report, and staff leave request and decision. All are missing E2E_HR_FEATURES_ADMITTED, plus payroll and
  leave fixture ids. Printed NOT_PROVEN notes: BP-RECRUITMENT-PUBLISH-001, BP-RECRUITMENT-DECISION-001,
  BP-EMPLOYMENT-CASE-ROLES-001, BP-EMPLOYMENT-TERMS-001.
- list-a-recovery-acceptance OQ-96-MASK and BP-IDENTITY-RECOVERY-001 did not run: they are serial after the failed
  invitation journey.
