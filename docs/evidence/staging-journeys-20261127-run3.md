# Local staging journeys, third recorded run, on dev c3097c1efd (2026-11-27)

Local Docker staging only (compose project `bp-v1-20261120`), synthetic seed only. No hosted Supabase, Vercel or
provider was touched. This is local journey evidence. It does not show release readiness or anything live.

## Staging commit and rebuild

- Staging tree `~/Projects/BrightPath-runtime/work/staging-20261123` was fast-forwarded from `d069a2e2a2` to
  `c3097c1efd` (`git fetch origin dev`, then `git merge --ff-only c3097c1efd`). That was the only git change.
- New migrations: none. `git diff --name-only d069a2e2a2..c3097c1efd -- supabase/migrations` printed nothing
  (count 0), so no migration was applied.
- Backend: `docker compose $BP_COMPOSE_FILES up -d --build backend` (the staging env file sourced in bash) exited 0.
  After it, `bp-v1-20261120-backend-1` showed `Up About a minute (healthy)`.
- Seed resume: `BP_SEED_RESUME=grants E2E_SIGN_SYNTHETIC_ASSESSMENT_POLICY=true node seed/e2e-principals.mjs`
  (with `COMPOSE_PROJECT_NAME=bp-v1-20261120`) exited 0. Grants, the signed policy, the invoice and the payer
  relationship were already live and skipped. The guardian relationship (revoked by the previous run's revoke
  journey) was created again through `POST /relationships` and read back live. `e2e-fixtures.local.env` was
  rewritten (34 keys named in the seed log, now including `COMPOSE_PROJECT_NAME`).
- Health: `GET https://bp-staging.localhost:18443/api/v1/health` with `deploy/selfhost/staging/certs/ca.pem`
  answered 200, both after the rebuild and after the last journey.
- `docker-compose.release-local.yml` was neither edited nor committed (same SHA-1 `9b1017de61c1...` before and
  after the run).

### P7 seed extension

`seed/e2e-principals-p7.mjs` is a module, not a command. Its header says the writer SQL
(`seed/e2e-principals-p7.sql`, fixed ids, `ON CONFLICT DO NOTHING`) runs through psql with `ON_ERROR_STOP=1`, and
`seed/e2e-principals.mjs` applies it (in resume mode at line 1036) and then exports the fixture keys.

- First run (inside the seed resume above). Row counts in the 21 tables the SQL writes went from conduct, library,
  transport, asset and stock = 0 to 1 each (`route_stops` 2). Admission application, dormitory and conversation
  rows were already there. The fixtures file now names all 14 `P7_OPS_B_FIXTURE_KEYS`.
- Second run: the module's own `readP7Sql` applied again through the same psql command, then `P7_FIXTURE_SQL`
  read before and after. Result: `p7 sql rc=0`, command tags `{"INSERT 0 0":21}`, 0 ERROR lines, fixture export
  19 keys with the same SHA-256 prefix before and after (`same=true`). The 21 table row counts were unchanged. The
  second run changed nothing.

Runner: `~/Library/Application Support/BrightPath/tools/workers/run-listA-dev.sh <spec>`, one spec file at a time,
one Playwright worker, with `COMPOSE_PROJECT_NAME=bp-v1-20261120` exported for every run. Logs are under
`~/Projects/BrightPath-runtime/evidence/listA-20261123/`. The runner passes the shell environment through to the
portal build. `VITE_COMMS_VERSIONS_ENABLED=true` reached the communication build: test 1 of that file asserts
"the portal build must set VITE_COMMS_VERSIONS_ENABLED=true", and it passed. `PORTAL_BUILD_MODE=test` was set for
the guardian and LMS runs.

## Regression

`e2e/list-a-academic.spec.ts`: 5 of 5 passed (`run-071756.log`, "5 passed (54.0s)"). No regression.

## Results table (final run per file; reruns noted)

| Spec file | Run log | Passed | Failed | Skipped | Did not run |
|---|---|---|---|---|---|
| e2e/list-a-academic.spec.ts | run-071756.log | 5 | 0 | 0 | 0 |
| e2e/list-a-recovery-acceptance.spec.ts | run-072047.log | 0 | 1 | 0 | 2 |
| e2e/list-p3-guardian.spec.ts (PORTAL_BUILD_MODE=test) | run-072436.log | 8 | 0 | 0 | 0 |
| e2e/full-admissions-academics.spec.ts | run-072749.log | 6 | 1 | 0 | 0 |
| e2e/full-school-ops-a.spec.ts | run-091846.log (first: run-073430.log, 17/4/7/0) | 18 | 3 | 7 | 0 |
| e2e/full-school-ops-b.spec.ts | run-081746.log (first: run-074806.log, 0/14/0/4) | 0 | 14 | 0 | 4 |
| e2e/full-communication.spec.ts (VITE_COMMS_VERSIONS_ENABLED=true) | run-084207.log | 11 | 0 | 0 | 0 |
| e2e/full-hr.spec.ts | run-084641.log | 6 | 3 | 0 | 0 |
| e2e/full-lms.spec.ts (PORTAL_BUILD_MODE=test) | run-085153.log | 16 | 0 | 0 | 0 |
| e2e/full-commercial-platform.spec.ts | run-090342.log | 10 | 1 | 0 | 0 |
| e2e/full-tertiary-tvet.spec.ts | run-090748.log | 0 | 0 | 0 | 0 (not declared) |
| Total | | 80 | 23 | 7 | 6 |

Previous record (`staging-journeys-20261126-rerecord.md`): 57 passed, 12 failed, 5 skipped, 3 did not run.

### Passing tests by kind, per file

Kinds:
- POSITIVE: the test proves a success path or read-back.
- DENY-PROPERTY: the requirement is itself a refusal or non-disclosure property, and the test proves it.
- NOT_PROVEN: the title starts with NOT_PROVEN, so the test proves only a refusal or fail-closed path.
- SMOKE: the screen opens; the title says it proves no requirement row (counted apart, LMS only).

| Spec file | POSITIVE | DENY-PROPERTY | NOT_PROVEN | SMOKE |
|---|---|---|---|---|
| list-a-academic | 1 | 0 | 4 | 0 |
| list-a-recovery-acceptance | 0 | 0 | 0 | 0 |
| list-p3-guardian | 5 | 2 | 1 | 0 |
| full-admissions-academics | 0 | 4 | 2 | 0 |
| full-school-ops-a | 0 | 17 | 1 | 0 |
| full-school-ops-b | 0 | 0 | 0 | 0 |
| full-communication | 0 | 3 | 8 | 0 |
| full-hr | 0 | 6 | 0 | 0 |
| full-lms | 0 | 0 | 7 | 9 |
| full-commercial-platform | 1 | 3 | 6 | 0 |
| full-tertiary-tvet | 0 | 0 | 0 | 0 |

## Passing tests (exact titles)

### e2e/list-a-academic.spec.ts (run-071756.log)
- POSITIVE: BP-ACADEMIC-CALENDAR-001: the administrator drafts one term for the seeded academic year, publishes the draft after confirming, and after a reload the version reads Published (in force)
- NOT_PROVEN: NOT_PROVEN: BP-ACADEMIC-LEVEL-001 (release admission off: locale-policy-operations.catalogue.ts admits no LOCALE_LEVEL_STRUCTURE_* operation, every call answers 404 RELEASE.OPERATION.DISABLED). Proven here only: the administrator reaches the level structure screen and it shows that disabled state
- NOT_PROVEN: NOT_PROVEN: BP-ACADEMIC-SUBJECT-001 (release admission off: locale-policy-operations.catalogue.ts admits no LOCALE_SUBJECT_* operation, every call answers 404 RELEASE.OPERATION.DISABLED). Proven here only: the administrator reaches the subjects screen and it shows that disabled state
- NOT_PROVEN (body is a positive journey, see note): NOT_PROVEN: BP-ACADEMIC-COHORT-001 on the synthetic seed (ACADEMIC_INSTITUTION_MODEL_UNAVAILABLE: the seeded tenant type is not a school institution level (synthetic-seed.sql writes tenants.type = standalone); it also needs the published calendar). Journey: the administrator publishes a cohort at grade level G7 with capacity 30 in the published calendar version, and after a reload it is listed as version 1
- NOT_PROVEN (body is a positive journey, see note): NOT_PROVEN: BP-ACADEMIC-ASSIGNMENT-001 on the synthetic seed (it needs the published cohort, blocked by ACADEMIC_INSTITUTION_MODEL_UNAVAILABLE: the seeded tenant type is not a school institution level (synthetic-seed.sql writes tenants.type = standalone)). Journey: the administrator assigns the seeded teacher to a subject of that cohort from today, open-ended, and after a reload the assignment is listed as version 1

Note (unchanged from the previous record): the cohort and assignment tests assert the success notice and the
read-back after a reload, but their titles say NOT_PROVEN. They are counted as NOT_PROVEN here. Whether they count
for the requirement is the owner's decision.

### e2e/list-p3-guardian.spec.ts (run-072436.log)
- POSITIVE: P3 G-04/G-06 (BP-GUARDIAN-LINK-001): the guardian signs in and sees only their live learner
- POSITIVE: P3 G-05 (PR #717): the live guardian relationship opens every learner-scoped disclosure path; the legacy link is also present
- POSITIVE: P3 G-04 revoke: the guardian loses the learner immediately after staff revoke the relationship
- DENY-PROPERTY: P3 G-05 (PR #717, R6, R12): after the revoke the surviving legacy link never re-admits the learner on any disclosure path
- NOT_PROVEN: NOT_PROVEN: P3 G-09 (PR #717) the consent representative check after revoke - consent.scoped.* is granted to nobody (Q-09) and the age basis is UNKNOWN (Q-01), so the browser cannot reach that check; only the legacy consent reads are observed
- POSITIVE: P3 P-02: a non-guardian payer sees only delegated invoices
- POSITIVE: P3 S-01/S-02 (PR #736): the synthetic learner signs in and sees only their own record
- DENY-PROPERTY: P3 S-02 / Q-06 (feature-01 FR-014, R17): the learner's own grades stay hidden

### e2e/full-admissions-academics.spec.ts (run-072749.log)
- DENY-PROPERTY: BP-ADMISSION-DECIDE-001 deny-by-default (OWNER-GRANT-001 undecided, no /admissions route in the administrator allowlist): the administrator never reaches the applications queue or the lead inbox
- DENY-PROPERTY: BP-EXPORT-001 deny-by-default (no V1 profile enables exports, OWNER-EXPORT-001): /exports is absent from the build, so the administrator gets the not-found page and never the exports screen
- DENY-PROPERTY: BP-TRANSCRIPT-001 deny-by-default (the profile collects no transcripts): the administrator never reaches the transcript request queue
- DENY-PROPERTY: BP-TIMETABLE-VIEW-001 list B gate: the administrator reaches the timetable page and it says "Not available in this release." with no authoring tab
- NOT_PROVEN: NOT_PROVEN: BP-APPLICATION-REVIEW-001 (OWNER-GRANT-001 undecided: no role holds the review capability, and /admissions is not admitted in FIRST_SCHOOL_PORTAL_V1). Proven here only the fail-closed behaviour: the administrator never reaches the review screen, sees no "Record review" control or "Review recorded." notice, and sends no admissions write
- NOT_PROVEN: NOT_PROVEN: BP-ADMISSION-DECIDE-001 (same blockers; the decision capability is separate from review and no role holds it). Proven here only the fail-closed behaviour: the administrator never reaches the decision screen, sees no "Record decision" control or "Decision N recorded" notice, and sends no admissions write

### e2e/full-school-ops-a.spec.ts (run-091846.log)
- DENY-PROPERTY: FR-009 BP-RELEASE-AC-001: the school administrator is answered the typed release denial
- DENY-PROPERTY: FR-009 BP-RELEASE-AC-001: a teacher is answered the typed release denial
- DENY-PROPERTY: FR-009 / FR-008 BP-HEALTH-BILLING-001: finance staff cannot reach clinical content
- DENY-PROPERTY: FR-009 BP-RELEASE-AC-001: a guardian is answered the typed release denial
- DENY-PROPERTY: FR-009 BP-RELEASE-AC-001: a learner is answered the typed release denial
- DENY-PROPERTY: FR-009: the clinical portal routes are absent, not merely hidden
- DENY-PROPERTY: FR-001 FR-002 BP-CLINICAL-CARE-BOUNDARY-001: GET /students/:id exposes no diagnosis, medication or clinical field
- DENY-PROPERTY: FR-001 FR-009 BP-COUNSEL-CASE-NOTE-001: the school administrator cannot read case notes or holds
- DENY-PROPERTY: FR-002 FR-009 BP-COUNSEL-REFERRAL-001: a teacher (referrer) gets no case content, only the typed denial
- DENY-PROPERTY: FR-002 FR-007 BP-COUNSEL-CASE-PRIVACY-001: finance staff are refused
- DENY-PROPERTY: FR-002 FR-007 BP-COUNSEL-CASE-PRIVACY-001: a guardian is refused
- DENY-PROPERTY: FR-002 FR-007 BP-COUNSEL-CASE-PRIVACY-001: a learner is refused
- DENY-PROPERTY: FR-009 BP-BOARDING-WELFARE-001: finance staff are refused the welfare read and the dashboard
- DENY-PROPERTY: FR-009 BP-BOARDING-WELFARE-001: a guardian is refused the welfare read and the dashboard
- DENY-PROPERTY: FR-009 BP-BOARDING-WELFARE-001: a learner is refused the welfare read and the dashboard
- DENY-PROPERTY: FR-009 BP-BOARDING-WELFARE-001: a teacher without the welfare capability is refused the welfare read
- DENY-PROPERTY: FR-001 FR-009 BP-BOARDING-CUSTODY-001: the dashboard carries no welfare, health, conduct or counselling field
- NOT_PROVEN: NOT_PROVEN: BP-BOARDING-CUSTODY-001 dormitory dashboard screen content (FR-010: no boarding operation is in FIRST_SCHOOL_PORTAL_V1, so no role route allowlist or grant binding owns /boarding and the screen has no reachable success path). Proven here only the fail-closed path a user takes: the boarding overview that links each dormitory dashboard, and the dashboard URL itself, turn the administrator away without the dashboard, its notice or a welfare link
- Skipped (7, test.skip, all NOT_PROVEN in their titles): BP-COUNSEL-DISCLOSE-001 / BP-COUNSEL-SAFEGUARDING-EVIDENCE-001 / BP-COUNSEL-SUPPORT-PLAN-001 write paths; BP-BOARDING-WELFARE-001 exact status of an outsider welfare read; BP-BOARDING-PLACE-001; BP-BOARDING-OCCUPANCY-001; BP-BOARDING-ROLL-CALL-001; BP-BOARDING-LEAVE-APPROVE-001; BP-BOARDING-DEPART-001 / HANDOVER-001 / RETURN-001.

Student journeys: the learner tests in this file are now declared and passed (clinical "a learner is answered the
typed release denial", counselling "a learner is refused", boarding "a learner is refused the welfare read and the
dashboard"). The file printed no `NOT VERIFIED` line.

### e2e/full-communication.spec.ts (run-084207.log)
- NOT_PROVEN: NOT_PROVEN: FR-001 BP-ANNOUNCEMENT-001 publishing an ordinary announcement as version 1 (FIRST_SCHOOL_PORTAL_V1 keeps announcements disabled, LB-07-COMMS: no announcement operation is admitted). Proven here only: the administrator composes and presses Publish, the server answers the publish 404 RELEASE.OPERATION.DISABLED, the page shows that code and no "Published as version 1." notice, and the history read is refused the same way
- NOT_PROVEN: NOT_PROVEN: FR-001 BP-ANNOUNCEMENT-001 a correction appending version 2 and a withdrawal version 3 (no announcement can be published on FIRST_SCHOOL_PORTAL_V1, LB-07-COMMS, so none exists to correct). Proven here only: opening an announcement history answers RELEASE.OPERATION.DISABLED in the dialog with no Correct or Withdraw control, and the server refuses the history read the same way
- NOT_PROVEN: NOT_PROVEN: FR-013 BP-MESSAGE-EDIT-001 FR-014 BP-MESSAGE-RETRACT-001 the author reading the original version and retracting the seeded message (message edit and retract are full-scope rows FIRST_SCHOOL_PORTAL_V1 does not admit, LB-07-COMMS; the teacher label owns no announcements and messages route). Proven here only: the teacher is sent to the teacher home without the screen or a Retract control, and the server answers the message history read 404 RELEASE.OPERATION.DISABLED
- DENY-PROPERTY: FR-024 (no BP id in the spec row): a teacher is refused report, block and preference reads without a grant (deny by default)
- DENY-PROPERTY: FR-024 (no BP id in the spec row): a teacher without a moderation grant sees no case list
- NOT_PROVEN: NOT_PROVEN: FR-007 BP-COMMS-MODERATE-001 FR-010 BP-COMMS-MODERATION-RESTRICT-001 (the grant source for triage, decide and restrict is undecided: OWNER-GRANT-001)
- DENY-PROPERTY: FR-024 (no BP id in the spec row): a guardian reaches no staff communication screen or moderation read
- NOT_PROVEN: NOT_PROVEN: FR-012 BP-COMMS-PREFERENCE-001 (setting a preference needs communication.preference.set; the grant source is undecided: OWNER-GRANT-001)
- NOT_PROVEN: NOT_PROVEN: FR-016 BP-COMMS-REPORT-001 FR-001 BP-COMMS-BLOCK-001 (report and block need seeded conversations, a message from another participant and a grant; none is decided)
- NOT_PROVEN: NOT_PROVEN: FR-003 BP-COMMS-EMERGENCY-001 (emergency stays unavailable until the profile proves authority, two-person confirmation and a rehearsed manual fallback; owner-gated)
- NOT_PROVEN: NOT_PROVEN: FR-013 BP-COMMS-PROVIDER-CHANNEL-001 FR-014 BP-COMMS-READ-ACK-001 (no provider is admitted in the first-school profile: OWNER-PROVIDER-001; accepted, pushed and read cannot be exercised)

### e2e/full-hr.spec.ts (run-084641.log)
- DENY-PROPERTY: BP-RECRUITMENT-REQUISITION-DENIED: the administrator is turned away from /portal/staff/recruitment/requisitions and the server refuses /recruitment/requisitions
- DENY-PROPERTY: BP-RECRUITMENT-INBOX-DENIED: the administrator is turned away from /portal/staff/recruitment/applications and the server refuses /recruitment/policies
- DENY-PROPERTY: BP-LEAVE-REQUEST-DENIED (my leave): the administrator is turned away from /hr/work-leave/leave and the server refuses /staff/leave/requests
- DENY-PROPERTY: BP-LEAVE-DECIDE-DENIED (queue): the administrator is turned away from /hr/work-leave/leave/queue and the server refuses /staff/leave/requests
- DENY-PROPERTY: BP-LEAVE-LEGACY-DENIED: the administrator is turned away from /hr/leave-requests and the server refuses /staff/leave/balance/00000000-0000-4000-8000-000000000000
- DENY-PROPERTY: BP-EMPLOYMENT-CONCERN-DENIED: the administrator is turned away from /employment/report-concern and the server refuses /staff/00000000-0000-4000-8000-000000000000/exits

### e2e/full-lms.spec.ts (run-085153.log)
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
- NOT_PROVEN: NOT_PROVEN: BP-BLUEPRINT-0654-001 the student role is granted no assignment screen, so /student/assignments turns the learner away (undecided: Q-07 learner self-access)
- NOT_PROVEN: NOT_PROVEN: BP-BLUEPRINT-0658-001 the student role is granted no quiz screen, so the learner is turned away (undecided: Q-07, feature-69 online-only quiz recovery)
- NOT_PROVEN: NOT_PROVEN: BP-BLUEPRINT-0633-001 the student role is granted no transcript screen, so the learner is turned away (undecided: Q-07)
- NOT_PROVEN: NOT_PROVEN: BP-BLUEPRINT-0650-001 forums are granted to no role, so the learner is turned away from /lms/forums (undecided: learner forum access)

Student journeys: the four "P7 LMS: learner journeys (routes mounted in a test build only)" tests are now declared
and passed. The file printed no `NOT VERIFIED` line.

### e2e/full-commercial-platform.spec.ts (run-090342.log)
- NOT_PROVEN: NOT_PROVEN: OWNER-IDENTITY-001 self-service sign-up enablement is undecided; every sign-up URL is denied to /auth
- DENY-PROPERTY: feature 05 release-1 decision (OWNER-IDENTITY-001): the only account-creation path the sign-in page offers is invitation activation
- NOT_PROVEN: NOT_PROVEN: OWNER-FINANCE-001 which principal sees the tenant billing standing is undecided; no free plan is ever invented
- DENY-PROPERTY: feature 36 FR-009: a school administrator is refused the operator commercial offers read
- DENY-PROPERTY: feature 93 / ADR-006: a school administrator is turned away from every operator screen
- POSITIVE: platform operator reaches the tenant list, the entitlements console and the SaaS lifecycle console
- NOT_PROVEN: NOT_PROVEN: BP-SAAS-CATALOG-001 the operator reading the commercial offers (feature 36 Release Status: BP-SAAS-CATALOG-001 is List C, disabled, post-launch; saas.catalog.manage has no grant source in release 1, OWNER-GRANT-001). Proven here only: the operator reaches the commercial offers console, which shows a refusal and never an offer list or an invented free plan, and the server refuses GET /platform/commercial-offers with 403
- NOT_PROVEN: NOT_PROVEN: BP-BLUEPRINT-0700-001 staff reaching the alumni manager and the alumni dashboard (feature 46 OWNER-EVENT-001: alumni events and the event feed stay disabled in V1; feature 50: alumni is entirely outside the first-school profile; feature 44/45: a role label creates no alumni authority). Proven here only: the administrator stays on /alumni but the alumni manager never renders and the page shows "Failed to load", and the server refuses the alumni events read both screens use with 403 ALUMNI.EVENT.CAPABILITY_REQUIRED
- NOT_PROVEN: NOT_PROVEN: BP-BLUEPRINT-0685-001 which grants admit the alumni directory is undecided; no contact is published by default
- NOT_PROVEN: NOT_PROVEN: BP-BLUEPRINT-0710-FUND-ALLOCATE-001 the alumni contribution provider is undecided; no card entry is offered

## Failing tests

Classes: (a) product bug, (b) test bug (wrong selector, label, route or assumption), (c) environment or seed gap.

| Spec / test title | Class | One-line evidence |
|---|---|---|
| list-a-recovery-acceptance: BP-INVITATION-ISSUE-001 and BP-INVITATION-ACCEPT-001: an invited teacher opens the mailed setup link, sets a password, is accepted and lands signed in with the teacher role | (a) portal, expected | Same as before (portal fix not merged): `getByRole('heading', { name: 'Set your password and join' })` "element(s) not found" at line 125; the page snapshot shows heading "Welcome back" / "Sign in to your BrightPath school portal" (the signed-out invitee is sent to `/auth`). |
| list-a-recovery-acceptance: NOT_PROVEN: OQ-96-MASK the masked invitation address on the accept screen is undecided | did not run | Serial after the failure above. |
| list-a-recovery-acceptance: BP-IDENTITY-RECOVERY-001: the invitee requests a reset from the sign-in page, sets a new password from the mailed link and signs in with it; the spent link and the old password are refused | did not run | Serial after the failure above. |
| full-admissions-academics: NOT_PROVEN: BP-REPORT-CARD-ISSUE-001 report cards are disabled in FIRST_SCHOOL_PORTAL_V1 but the legacy generator screen is mounted. Proven here only: asking for a seeded learner's report card hands the browser no file and shows no success notice | (c) staging release gate (as before) | `a disabled report card must not be issued` Expected `>= 400`, Received `200`; backend: `ReleaseOperationGuard operation_gate_denied_total{class=UNMAPPED,reason=UNLISTED_BINDING} binding=GET /api/v1/report-cards/student/:studentId` then `"statusCode":200`. The staging gate only warns; if an enforcing runtime also serves it, this is (a). |
| full-school-ops-a: FR-001 FR-009: the case screen shows its denied state and no case content to the administrator | (b), newly declared | `getByText('Not available')` not found within 30 s; the administrator lands on heading "Admin Dashboard". feature-10 FR-009: until a profile enables counselling "its routes ... MUST be absent from the production artifact", so the test's assumption that `/portal/counseling/cases/:id` renders its own denied state does not hold for this build. |
| full-school-ops-a: FR-002 BP-COUNSEL-REFERRAL-001: the referrer sees the denied state on My referrals, with no notes column or risk label | (b), newly declared | Same: `getByText('Not available')` not found; the teacher lands on "Teacher Dashboard" (feature-10 FR-009, as above). |
| full-school-ops-a: FR-009 BP-BOARDING-WELFARE-001: the restricted welfare screen shows no event to a teacher without the capability | (b), newly declared | `getByRole('heading', { name: /welfare support \(restricted\)/i })` not found; the teacher lands on "Teacher Dashboard". feature-06 screen table: "restricted screen visible only to the welfare capability", so the screen is correctly not shown to this teacher, and the test assumes it would be. |
| full-school-ops-b: BP-BLUEPRINT-0734-001 / BP-BLUEPRINT-0741-001: the case list names the report an allegation, not a finding, and the school administrator never holds every purpose partition | (b), newly declared | `getByRole('heading', { name: /^conduct cases$/i })` not found; the administrator lands on "Admin Dashboard". P7_ROUTE_ACCESS_FINDINGS.md: no product route issues a conduct purpose grant to the administrator, so the conduct journeys "are expected to find no case until that grant source is decided". |
| full-school-ops-b: BP-BLUEPRINT-0741-001: every locked case tab answers with the locked purpose row and shows no record | (b), newly declared | `getByRole('heading', { name: /^Case 5E1F0028$/i })` not found; lands on "Admin Dashboard" (same cause). |
| full-school-ops-b: BP-BLUEPRINT-0735-001: the protective measure is shown as protection with an independent review time, never as a sanction | (b), newly declared | `getByRole('heading', { name: /^Case 5E1F0028$/i })` not found; lands on "Admin Dashboard" (same cause). |
| full-school-ops-b: BP-BLUEPRINT-0743-001: a hearing with no receipts cannot be finalized; the first missing condition is accessible notice | (b), newly declared | `getByRole('heading', { name: /^hearing checklist$/i })` not found; lands on "Admin Dashboard" (same cause). |
| full-school-ops-b: BP-LIBRARY-CATALOGUE-001: the catalogue lists the seeded title with its author, category and availability | (b), newly declared, with a portal/backend note | `getByRole('table', { name: 'Library titles' })` not found; the page shows "The catalogue could not be loaded Request ID: 96684ff4-..."; backend `registry_unknown_code code=LIBRARY_NOT_RELEASED status=404 correlation_id=96684ff4-...`. Library is not released, so the positive journey assumes a profile that admits it. Note: the code is unregistered and the portal shows a generic load error, not a denied state. In the first run (run-074806) this test failed on the sign-in budget instead. |
| full-school-ops-b: BP-LIBRARY-LOAN-001: the librarian checks out one available copy to a borrower; the loan reads back with its due date and the copy is then not available to lend | (c) sign-in budget | `signInMfaStep(page).waitFor` timed out at auth.fixture.ts:133; the page alert reads "We could not sign you in with those details. Check them and try again, or reset your password." Each failure above discarded the administrator session, so the 6th sign-in exceeded 5 per 900 s. Same in both runs. |
| full-school-ops-b: NOT_PROVEN: BP-TRANSPORT-ROUTE-001 adding a route and reading it back (...) | (c) sign-in budget | Same sign-in alert, both runs. The refusal was not evaluated. |
| full-school-ops-b: NOT_PROVEN: BP-TRANSPORT-ROUTE-001 publishing the seeded draft route as a new immutable version (...) | (c) sign-in budget | Same, both runs. |
| full-school-ops-b: NOT_PROVEN: BP-TRANSPORT-ASSIGN-001 assigning the seeded learner with guardian custody on record a seat on the seeded trip (...) | (c) sign-in budget | Same, both runs. |
| full-school-ops-b: NOT_PROVEN: BP-TRANSPORT-ASSIGN-001 the "Not assigned" refusal for the seeded learner with no guardian custody or transport consent on record (...) | (c) sign-in budget | Same, both runs. |
| full-school-ops-b: NOT_PROVEN: BP-BLUEPRINT-0758-001 reserving the seeded asset for a staff recipient and handing it over once (...) | (c) sign-in budget | Same, both runs. |
| full-school-ops-b: NOT_PROVEN: BP-BLUEPRINT-0761-001 the read-only stock advisories tab (...) | (c) sign-in budget | Same, both runs. |
| full-school-ops-b: BP-BLUEPRINT-0755-001: a physical count is recorded beside the ledger and opens a variance; the on-hand balance does not change | (c) sign-in budget | Same, both runs. |
| full-school-ops-b: NOT_PROVEN: BP-ICT-SUPPORT-TICKET-001 raising and tracking an ICT ticket (...) | (c) sign-in budget | Same, both runs. |
| full-school-ops-b: BP-BLUEPRINT-0743-001: a notice not given in an accessible format ...; an accessible notice satisfies notice only ...; NOT_PROVEN: BP-BLUEPRINT-0743-FINDING-001 ...; BP-LIBRARY-RETURN-001 ... | did not run (4) | Serial after the conduct hearing and library loan failures. |
| full-hr: BP-PAYROLL-RUN-DENIED: the administrator sees the payroll disabled notice on /staff/payroll with no payroll data or action, and the server answers /payroll/runs with the disabled response | (a) backend (as before) | `GET /payroll/runs answered 403 payroll.capability_required`; feature-29 O-53-4 (DECIDED) requires a byte-identical 404 `RELEASE.OPERATION.DISABLED`. |
| full-hr: BP-PAYROLL-RUN-DENIED (run workspace): ... /payroll/runs/00000000-0000-4000-8000-000000000000 with the disabled response | (a) backend (as before) | `GET /payroll/runs/00000000-0000-4000-8000-000000000000 answered 403 payroll.capability_required`. |
| full-hr: BP-PAYROLL-PAYSLIP-DENIED: ... and the server answers /payroll/payslips with the disabled response | (a) backend (as before) | `GET /payroll/payslips answered 403 payroll.capability_required`; Received array `["RELEASE.OPERATION.DISABLED", "RELEASE.AUTHORITY.UNAVAILABLE", "RELEASE_AUTHORITY_UNAVAILABLE"]`. |
| full-commercial-platform: feature 93 alias: /settings/billing forwards to subscription billing and keeps its query | (b) REGRESSION in result, timing-dependent test | Passed in the previous record, fails now: `expect(new URL(page.url()).search).toContain('upgrade=true')`, Received string `""`. The page reached "Subscription Billing", so the alias forwarded. `SubscriptionBillingPage.tsx:60-64` reads `upgrade=true`, then deletes it with `setSearchParams(next, { replace: true })`; that file was last changed in 1868c5d56a (2026-08-25), so it did not change between d069a2e2a2 and c3097c1efd. The test reads the URL after the page has consumed the parameter. Whether it passes depends on timing; no product change caused this. |

## Comparison with the previous record (dev d069a2e2a2)

Regressions (passed before, fail now):
- full-commercial-platform "feature 93 alias: /settings/billing forwards to subscription billing and keeps its
  query". Diagnosis above: a timing-dependent test, (b). The product file did not change.
- full-school-ops-a "FR-001 FR-009 BP-BOARDING-CUSTODY-001: the dashboard carries no welfare, health, conduct or
  counselling field" failed in the first run (run-073430: `locator.waitFor: Timeout 10000ms exceeded` waiting for
  the email field at auth.fixture.ts:88) and passed in the rerun (run-091846). It is not counted as a regression.

Newly passing (failed or did not run before; each now carries a NOT_PROVEN title and proves a refusal only):
- full-communication: NOT_PROVEN FR-001 BP-ANNOUNCEMENT-001 publishing (was "FR-001 BP-ANNOUNCEMENT-001: the
  administrator publishes one ordinary announcement; the server holds version 1", failed); NOT_PROVEN FR-001
  BP-ANNOUNCEMENT-001 correction and withdrawal (did not run before); NOT_PROVEN FR-013 BP-MESSAGE-EDIT-001 FR-014
  BP-MESSAGE-RETRACT-001 (failed before).
- full-commercial-platform: NOT_PROVEN BP-SAAS-CATALOG-001 operator commercial offers (was "feature 36 FR-009:
  commercial offers read as unavailable or listed ...", failed); NOT_PROVEN BP-BLUEPRINT-0700-001 alumni manager
  and dashboard (was "feature 44-50: staff reach the alumni manager and the alumni dashboard", failed).
- No positive journey is newly passing.

Newly declared (not declared before):
- full-school-ops-a (student fallback): 20 more tests. The Clinical journey (6), Counselling journey (7 + 1
  skipped) and Boarding welfare journey (5 + 1 skipped) are now declared. 15 of them pass, 3 fail as (b) above and
  2 are skipped. Before this run the file declared 8 tests (3 passed, 5 skipped); now it declares 28.
- full-lms (student fallback): the 4 learner journeys (BP-BLUEPRINT-0654-001, 0658-001, 0633-001, 0650-001),
  all NOT_PROVEN, all pass.
- full-school-ops-b (P7 seed): 15 more tests. Conduct cases (3), conduct hearing (4), library catalogue (1),
  library circulation desk (2), transport route publication (1), seat assignment (1), seat refusal (1), asset
  assignment (1) and stock count (1). None passes (see failures). The file printed no `NOT VERIFIED` line.

Not a regression: list-p3-guardian, list-a-academic, full-admissions-academics, full-hr and full-lms keep every
test that passed before.

## Could not be run, and why

- full-school-ops-b, 9 tests: library loan, the four transport NOT_PROVEN refusals, asset handover, stock
  advisories, stock count and ICT. These were never evaluated: both runs used up the administrator's sign-in budget
  (5 per 900 s). Each of the first 4-5 failures discarded the session, so the next test signed in again. The file
  was rerun once after a 15-minute wait, as the procedure allows, and failed the same way. To evaluate these
  refusals, run them without the conduct and library tests that fail first, or with a larger sign-in budget.
  Neither was done here. Four more tests did not run (serial).
- e2e/full-tertiary-tvet.spec.ts: not declared, as expected (no tertiary tenant is seeded). Log lines:
  `NOT VERIFIED: list A journey "tertiary and TVET" was not declared; missing: E2E_TERTIARY_TENANT` and
  `"TVET competency completion" ... missing: E2E_TERTIARY_TENANT, E2E_TERTIARY_LEARNER_ID, E2E_TVET_PROGRAMME_ID`,
  then `Error: No tests found.`
- full-hr journeys not declared (unchanged): employment concern report, payroll approval separation of duties,
  recruitment requisition draft, staff leave request and decision. All are missing `E2E_HR_FEATURES_ADMITTED`, plus
  the payroll and leave fixture ids. The P7 seed writes no HR row by design.
- list-p3-guardian: "P3 G-10 guardian invitation" was not declared; missing `E2E_INVITE_GUARDIAN_RELATIONSHIP_ID,
  E2E_INVITE_GUARDIAN_LEARNER_ID, E2E_INVITE_GUARDIAN_SCHOOL_ID`.
- list-a-recovery-acceptance OQ-96-MASK and BP-IDENTITY-RECOVERY-001 did not run: they are serial after the
  invitation journey, which failed as expected.
