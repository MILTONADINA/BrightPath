# Local staging journeys, fourth recorded run, on dev 115999edb9 (2026-11-27)

Local Docker staging only (compose project `bp-v1-20261120`), synthetic seed only. No hosted Supabase, Vercel or
provider was touched. This is local journey evidence. It does not show release readiness or anything live.

What ran: the journey specs and portal of this job's change (branch `feature/journeys-fix-3-20261127`) on top of dev
115999edb9 (Batch 7), against a backend rebuilt from 115999edb9. Run 3 is
`docs/evidence/staging-journeys-20261127-run3.md`.

## Staging commit and rebuild

- Staging tree `~/Projects/BrightPath-runtime/work/staging-20261123`: `git fetch origin dev`, then
  `git merge --ff-only 115999edb9` (from `c3097c1efd`). That was the only git change in the staging tree. 115999edb9
  is "Merge pull request #806 from MILTONADINA/feature/batch7-verified-20261127".
- New migrations: none. `git diff --name-only c3097c1efd..115999edb9 -- supabase/migrations` printed nothing, so no
  migration was applied.
- Backend: `docker compose $BP_COMPOSE_FILES up -d --build backend` (staging env file sourced in bash) printed
  `compose rc=0`; afterwards `bp-v1-20261120-backend-1 Up 53 seconds (healthy)` and
  `GET https://bp-staging.localhost:18443/api/v1/health` (staging CA) answered 200.
- Seed resume: `BP_SEED_RESUME=grants E2E_SIGN_SYNTHETIC_ASSESSMENT_POLICY=true node seed/e2e-principals.mjs`
  (`COMPOSE_PROJECT_NAME=bp-v1-20261120`) printed `seed rc=0`. Grants, the signed policy and the invoice were already
  live; the guardian relationship (revoked by run 3's revoke journey) was created again through `POST /relationships`
  and read back live. The seed applies the P7 writer SQL in resume mode.
- P7 seed, second application: `seed/e2e-principals-p7.sql` through `psql -v ON_ERROR_STOP=1` in the db container
  printed `p7 sql rc=0`, 0 `ERROR` lines and `21 INSERT 0 0`: it changed nothing. All 14 `P7_OPS_B_FIXTURE_KEYS` are
  present in `e2e-fixtures.local.env` (key names checked, values not printed).
- `docker-compose.release-local.yml` was not edited or committed (SHA-1 prefix `9b1017de61c1` before and after).

### Runner

`~/Library/Application Support/BrightPath/tools/workers/run-listA-dev.sh` builds and tests the portal of the staging
tree only (`cd "$T"`). It was copied to `run-listA-dev-v2.sh` next to it. The copy's only functional change is the
portal source: `BP_PORTAL_CLONE` names the clone whose portal is built, synced into the stack and whose specs run
(default: the staging tree). Because the specs then run outside the staging tree, the staging files they read by
relative path are passed absolutely through the overrides the fixtures already honour (`BP_SEED_CREDENTIALS`,
`BP_E2E_FIXTURES`); the build log's first line records the portal source commit and dirty-file count.

The portal source was a detached worktree of 115999edb9 with this job's working diff applied
(`portal source: .../wt-b7 (115999edb9, dirty files: 13)` in the build logs; two more files were added before the
last two runs, see "Changes made during the run"). One spec file at a time, one Playwright worker,
`COMPOSE_PROJECT_NAME=bp-v1-20261120`, starts spaced at least 240 s apart. Logs:
`~/Projects/BrightPath-runtime/evidence/listA-20261123/`. `VITE_COMMS_VERSIONS_ENABLED=true` for the communication
build, `PORTAL_BUILD_MODE=test` for the guardian and LMS builds.

### Changes made during the run (all in this job's commit)

- After run-105101 (admissions, first attempt), `auth.fixture.ts` gave the sign-in form 30 s instead of 10 s to appear
  (the first `/auth` load of that run timed out at `auth.fixture.ts:89`). Files run before this change: recovery,
  guardian, admissions (first attempt), ops-a, ops-b, communication, hr, lms, commercial (first attempt), tertiary.
- After run-111655 (commercial, first attempt), the alumni journey was updated to the Batch 7 product decision (see
  regressions).
- After run-115240 (recovery, diagnosis), the portal fix for the invitation link
  (`lib/auth/terminal-unauthorized-handler.ts`) was added; recovery (run-120146) and commercial (run-120717, the only
  file with signed-out journeys) were run again on that build. (That handler change was replaced at integration; see
  the correction under the invitation finding below.)
- After the run, `apps/portal/tsconfig.app.json` lists the new `e2e/session-state.ts` beside `e2e/auth.fixture.ts`
  (the portal typecheck ratchet reported TS6307 for it); type-checking only, nothing in the bundle changes.

## Part 1: sign-ins per role per file, before and after

Before: Playwright replaces the worker after every failed test, and the reused session lived only in worker memory,
so every failure cost the next journey a fresh sign-in. After: each role's Playwright storage state is kept per spec
file under the run's output directory (`e2e/session-state.ts`, mode 600, never printed, emptied by Playwright at each
run start), so a replacement worker restores it.

Counted two ways: accepted `POST /api/v1/auth/web-session/login` lines in the backend log inside each run's window,
attributed to a role by the user id of the next authenticated request (`user_roles`), and, after the change, the
fixture's own `[bff-login] principal=<p> spec=<file>` run-log line per BFF login call. Both agree for every run-4
row below (the backend count additionally includes sign-ins a journey makes itself, such as the invitee's).
Refused sign-ins never reach the backend log; they are taken from the run log's failures.

| Spec file | Run 3 (accepted logins, backend log) | Run 4 (`[bff-login]` lines = backend log) |
|---|---|---|
| list-p3-guardian | parent 2 (guardian, payer), admin 1, student 1 (run-072436) | guardian 1, payer 1, relationshipAdmin 1, learner 1 (run-104701) |
| full-admissions-academics | admin 2 (run-072749) | seededAdmin 1 (run-105101 and run-114440) |
| full-school-ops-a | admin 2, teacher 3, finance 2, parent 3, student 3 (run-073430 and again run-091846) | seededAdmin 1, teacher 1, finance 1, guardian 1, student 1 (run-105501) |
| full-school-ops-b | admin 4 (run-074806); admin 5 accepted + 9 journeys refused at sign-in (run-081746) | seededAdmin 1, 18 journeys evaluated (run-105901) |
| full-communication | admin 1, teacher 1, parent 3 (run-084207) | seededAdmin 1, teacher 1, guardian 1 (run-110301) |
| full-hr | admin 4 (run-084641) | seededAdmin 1 (run-110701) |
| full-lms | teacher 1, admin 1, student 1 (run-085153) | teacher 1, seededAdmin 1, student 1 (run-111101) |
| full-commercial-platform | admin 2, platform_admin 2 (run-090342) | seededAdmin 1, operator 1 (run-120717) |
| full-tertiary-tvet | not declared | seededAdmin 1 (run-113300) |
| list-a-recovery-acceptance | stepup 1 (run-072047) | stepup 1 (run-104155, run-115240, run-120146); the invitee's own sign-ins are the journey |

Journeys that prove sign-in, sign-out, MFA or session revocation keep their own sign-in (`freshSignIn`,
`forgetSession`, the `stepup` principal); the operator shares one sign-in only inside the read-only console describe
(`readOnlyJourneys`). No state is shared between principals.

A second harness defect showed in a pre-run: a restored guardian or learner session was "refused" (and signed in again)
because their home routes are absent from a release build, so the landing page has no signed-in shell. The restore now
asks `GET /auth/web-session/status` (200 means restored); run-105501 shows one sign-in for each of the five roles.

## Regression

`e2e/list-a-academic.spec.ts` no longer exists on dev: since c3097c1efd its journeys are `e2e/list-a-academic.ts`,
declared by `e2e/list-a-learners.spec.ts` (run 3's runner argument matched no file in this run: "No tests found",
run-103754). `e2e/list-a-learners.spec.ts`: 11 of 11 passed (run-113822, "11 passed (2.0m)"), including all five
list-a-academic journeys. No regression.

## Results table (final run per file)

| Spec file | Run log | Passed | Failed | Skipped | Did not run |
|---|---|---|---|---|---|
| e2e/list-a-learners.spec.ts (regression) | run-113822.log | 11 | 0 | 0 | 0 |
| e2e/list-a-recovery-acceptance.spec.ts | run-120146.log (also run-104155, run-115240) | 0 | 1 | 0 | 2 |
| e2e/list-p3-guardian.spec.ts (PORTAL_BUILD_MODE=test) | run-104701.log | 8 | 0 | 0 | 0 |
| e2e/full-admissions-academics.spec.ts | run-114440.log (first: run-105101, 5/2/0/0) | 6 | 1 | 0 | 0 |
| e2e/full-school-ops-a.spec.ts | run-105501.log | 28 | 0 | 0 | 0 |
| e2e/full-school-ops-b.spec.ts | run-105901.log | 5 | 13 | 0 | 0 |
| e2e/full-communication.spec.ts (VITE_COMMS_VERSIONS_ENABLED=true) | run-110301.log | 11 | 0 | 0 | 0 |
| e2e/full-hr.spec.ts | run-110701.log | 9 | 0 | 0 | 0 |
| e2e/full-lms.spec.ts (PORTAL_BUILD_MODE=test) | run-111101.log | 16 | 0 | 0 | 0 |
| e2e/full-commercial-platform.spec.ts | run-120717.log (first: run-111655, 9/2/0/0) | 11 | 0 | 0 | 0 |
| e2e/full-tertiary-tvet.spec.ts | run-113300.log | 2 | 1 | 0 | 0 |
| Total | | 107 | 16 | 0 | 2 |

Run 3: 80 passed, 23 failed, 7 skipped, 6 did not run (its regression file had 5 tests; this one has 11).

### Passing tests by kind, per file

Kinds as in run 3: POSITIVE (success path or read-back), DENY-PROPERTY (the requirement is a refusal or
non-disclosure property), NOT_PROVEN (title starts with NOT_PROVEN: proves a refusal or fail-closed path only),
SMOKE (screen opens, no requirement row).

| Spec file | POSITIVE | DENY-PROPERTY | NOT_PROVEN | SMOKE |
|---|---|---|---|---|
| list-a-learners | 7 | 0 | 4 | 0 |
| list-a-recovery-acceptance | 0 | 0 | 0 | 0 |
| list-p3-guardian | 5 | 2 | 1 | 0 |
| full-admissions-academics | 0 | 4 | 2 | 0 |
| full-school-ops-a | 0 | 20 | 8 | 0 |
| full-school-ops-b | 0 | 0 | 5 | 0 |
| full-communication | 0 | 3 | 8 | 0 |
| full-hr | 0 | 6 | 3 | 0 |
| full-lms | 0 | 0 | 7 | 9 |
| full-commercial-platform | 2 | 3 | 6 | 0 |
| full-tertiary-tvet | 0 | 2 | 0 | 0 |

## Passing tests (exact titles)

### e2e/list-a-learners.spec.ts (run-113822)
- POSITIVE: BP-LEARNER-ONBOARD-BATCH-001 / BP-ENROLMENT-CREATE-001: admin validates then commits a typed roster row; the learner reads back in the student list
- POSITIVE: BP-INVITATION-ISSUE-001: the school administrator invites a teacher after a password + TOTP step-up; the server records the pending invitation and shows its expiry
- POSITIVE: BP-INVITATION-REVOKE-001: the administrator revokes a pending invitation after confirming; the server answers revoked and the revoke action is gone
- POSITIVE: BP-SESSION-REVOKE-001 (named principal): the administrator signs the teacher out everywhere; the teacher loses protected access
- POSITIVE: BP-ASSESSMENT-POLICY-001: the school administrator publishes a grading policy version with exact decimal weights, a named rounding rule and an explicit treatment for every status; it reads back as the one current version
- POSITIVE: BP-ASSESSMENT-DEFINE-001: the school administrator defines an assessment for a seeded subject, cohort and period bound to the current policy version, with its maximum, unit, weight, date and a responsible teacher; it reads back as version 1
- POSITIVE: BP-ACADEMIC-CALENDAR-001: the administrator drafts one term for the seeded academic year, publishes the draft after confirming, and after a reload the version reads Published (in force)
- NOT_PROVEN: NOT_PROVEN: BP-ACADEMIC-LEVEL-001 (release admission off: locale-policy-operations.catalogue.ts admits no LOCALE_LEVEL_STRUCTURE_* operation, every call answers 404 RELEASE.OPERATION.DISABLED). Proven here only: the administrator reaches the level structure screen and it shows that disabled state
- NOT_PROVEN: NOT_PROVEN: BP-ACADEMIC-SUBJECT-001 (release admission off: locale-policy-operations.catalogue.ts admits no LOCALE_SUBJECT_* operation, every call answers 404 RELEASE.OPERATION.DISABLED). Proven here only: the administrator reaches the subjects screen and it shows that disabled state
- NOT_PROVEN (body is a positive journey, as in run 3): NOT_PROVEN: BP-ACADEMIC-COHORT-001 on the synthetic seed (ACADEMIC_INSTITUTION_MODEL_UNAVAILABLE: the seeded tenant type is not a school institution level (synthetic-seed.sql writes tenants.type = standalone); it also needs the published calendar). Journey: the administrator publishes a cohort at grade level G7 with capacity 30 in the published calendar version, and after a reload it is listed as version 1
- NOT_PROVEN (body is a positive journey, as in run 3): NOT_PROVEN: BP-ACADEMIC-ASSIGNMENT-001 on the synthetic seed (it needs the published cohort, blocked by ACADEMIC_INSTITUTION_MODEL_UNAVAILABLE: the seeded tenant type is not a school institution level (synthetic-seed.sql writes tenants.type = standalone)). Journey: the administrator assigns the seeded teacher to a subject of that cohort from today, open-ended, and after a reload the assignment is listed as version 1

### e2e/list-p3-guardian.spec.ts (run-104701)
Same eight titles and kinds as run 3 (5 POSITIVE: G-04/G-06, G-05, G-04 revoke, P-02, S-01/S-02; 2 DENY-PROPERTY:
G-05 after revoke, S-02 / Q-06; 1 NOT_PROVEN: G-09).

### e2e/full-admissions-academics.spec.ts (run-114440)
Same six passing titles and kinds as run 3 (4 DENY-PROPERTY: BP-ADMISSION-DECIDE-001 deny-by-default,
BP-EXPORT-001, BP-TRANSCRIPT-001, BP-TIMETABLE-VIEW-001; 2 NOT_PROVEN: BP-APPLICATION-REVIEW-001,
BP-ADMISSION-DECIDE-001).

### e2e/full-school-ops-a.spec.ts (run-105501)
The 17 DENY-PROPERTY and 1 NOT_PROVEN titles that passed in run 3 pass again, plus:
- DENY-PROPERTY: FR-001 FR-009 BP-COUNSEL-CASE-NOTE-001: the case screen is not shown to the administrator (feature 10: no screen unless the release profile enables the operation and the principal holds the capability); the case URL sends them to the admin home with no case tab or content
- DENY-PROPERTY: FR-002 FR-009 BP-COUNSEL-REFERRAL-001: My referrals is not shown to the teacher in this profile (feature 10: no screen unless the release profile enables the operation); the teacher lands on the teacher home with no notes column or risk label
- DENY-PROPERTY: FR-009 FR-010 BP-BOARDING-WELFARE-001: the restricted welfare screen (feature 06: visible only to the welfare capability) is not shown to a teacher without the capability; the teacher lands on the teacher home and no welfare event renders
- NOT_PROVEN: NOT_PROVEN: BP-COUNSEL-DISCLOSE-001 BP-COUNSEL-SAFEGUARDING-EVIDENCE-001 BP-COUNSEL-SUPPORT-PLAN-001 write paths (...). Proven here only: the screens a write starts from are not shown, so the administrator is sent home from the received-disclosures screen and offered no disclosure decision
- NOT_PROVEN: NOT_PROVEN: BP-BOARDING-WELFARE-001 exact status of an outsider welfare read (...). Proven here only: the welfare read of finance staff is refused with no data, whichever of the two statuses answers
- NOT_PROVEN: NOT_PROVEN: BP-BOARDING-PLACE-001 placement needs a seeded placement reviewer, bed and eligible learner; no such seed row or principal exists. Proven here only: /boarding/placements turns the administrator away (FR-010) and the screen offers no transition control
- NOT_PROVEN: NOT_PROVEN: BP-BOARDING-OCCUPANCY-001 (...). Proven here only: /boarding/occupancy turns the administrator away (FR-010) and the screen offers no transition control
- NOT_PROVEN: NOT_PROVEN: BP-BOARDING-ROLL-CALL-001 (...). Proven here only: /boarding/roll-call turns the administrator away (FR-010) and the screen offers no transition control
- NOT_PROVEN: NOT_PROVEN: BP-BOARDING-LEAVE-APPROVE-001 (...). Proven here only: /boarding/leave turns the administrator away (FR-010) and the screen offers no transition control
- NOT_PROVEN: NOT_PROVEN: BP-BOARDING-DEPART-001 BP-BOARDING-HANDOVER-001 BP-BOARDING-RETURN-001 (...). Proven here only: /boarding/transitions turns the administrator away (FR-010) and the screen offers no transition control

The seven run-3 `test.skip` NOT_PROVEN placeholders now each assert the fail-closed path their title names; the file
has no skipped test.

### e2e/full-school-ops-b.spec.ts (run-105901)
- NOT_PROVEN: NOT_PROVEN: BP-LIBRARY-CATALOGUE-001 the catalogue listing the seeded title with its author, category and availability (feature 23 Release Status: "Not listed: disabled (no reachable success path, BP-RELEASE-AC-001)"). Proven here only: the catalogue screen shows its denied state in place (Access denied, no titles table, no retry), and the server answers GET /library/titles 404 LIBRARY_NOT_RELEASED
- NOT_PROVEN: NOT_PROVEN: BP-LIBRARY-LOAN-001 the librarian checking out one available copy to a borrower (...). Proven here only: the circulation desk shows the library denied state in place with no checkout panel or copy search, and the server answers the desk copy read 404 LIBRARY_NOT_RELEASED
- NOT_PROVEN: NOT_PROVEN: BP-LIBRARY-RETURN-001 the desk recording a return and answering "Already returned" to a repeat (...). Proven here only: the circulation desk shows the library denied state in place with no return panel, and the server answers the desk copy read 404 LIBRARY_NOT_RELEASED
- NOT_PROVEN: NOT_PROVEN: BP-BLUEPRINT-0758-001 reserving the seeded asset for a staff recipient and handing it over once (...). Proven here only: the administrator is sent to the admin dashboard from /admin/asset-journeys without the workspace or a Reserve control, and the server answers the custody report 404 RELEASE.OPERATION.DISABLED
- NOT_PROVEN: NOT_PROVEN: BP-BLUEPRINT-0761-001 the read-only stock advisories tab (...). Proven here only: the administrator is sent to the admin dashboard from /admin/asset-journeys without the advisories tab or any order action, and the server answers GET /assets/stores/advisories 404 RELEASE.OPERATION.DISABLED

### e2e/full-communication.spec.ts (run-110301)
Same eleven titles and kinds as run 3 (3 DENY-PROPERTY, 8 NOT_PROVEN).

### e2e/full-hr.spec.ts (run-110701)
The six DENY-PROPERTY titles of run 3 pass again, plus:
- NOT_PROVEN: NOT_PROVEN: O-53-4 enforcing answer proven in backend e2e; report-only staging answers 403 payroll.capability_required. BP-PAYROLL-RUN-DENIED: the administrator sees the payroll disabled notice on /staff/payroll with no payroll data or action, and the server refuses /payroll/runs with 403 payroll.capability_required and no data
- NOT_PROVEN: NOT_PROVEN: O-53-4 enforcing answer proven in backend e2e; report-only staging answers 403 payroll.capability_required. BP-PAYROLL-RUN-DENIED (run workspace): ... /payroll/runs/00000000-0000-4000-8000-000000000000 with 403 payroll.capability_required and no data
- NOT_PROVEN: NOT_PROVEN: O-53-4 enforcing answer proven in backend e2e; report-only staging answers 403 payroll.capability_required. BP-PAYROLL-PAYSLIP-DENIED: ... /payroll/payslips with 403 payroll.capability_required and no data

### e2e/full-lms.spec.ts (run-111101)
Same sixteen titles and kinds as run 3 (9 SMOKE, 7 NOT_PROVEN).

### e2e/full-commercial-platform.spec.ts (run-120717)
The ten titles that passed in run 3 pass (the alumni one under its new title below), plus:
- POSITIVE: feature 93 alias: /settings/billing forwards to subscription billing and keeps its query
- NOT_PROVEN (new title): NOT_PROVEN: BP-BLUEPRINT-0700-001 staff reaching the alumni manager and the alumni dashboard (...). Proven here only: /alumni and /alumni/dashboard are absent from the release build (the not-found page, never the alumni manager), and the server refuses the alumni events read both screens use with 403 ALUMNI.EVENT.CAPABILITY_REQUIRED

### e2e/full-tertiary-tvet.spec.ts (run-113300)
- DENY-PROPERTY: BP-UX-WORKFLOW-SURFACE-001 (feature 41 FR-010): the school administrator is sent to the admin home from the tertiary admissions, registration, exams and standing screens and the TVET competency summary, and none of them renders
- DENY-PROPERTY: BP-UX-WORKFLOW-SURFACE-001 (feature 41 FR-010): the server refuses the prototype tertiary and TVET reads to the school administrator and returns no rows

## Failing tests

Classes: (a) product bug, (b) test bug, (c) environment, seed or staging-gate gap.

| Spec / test title | Class | One-line evidence |
|---|---|---|
| list-a-recovery-acceptance: BP-INVITATION-ISSUE-001 and BP-INVITATION-ACCEPT-001: an invited teacher opens the mailed setup link, sets a password, is accepted and lands signed in with the teacher role | (a) portal, diagnosed (see below); one cause fixed, one open | run-120146: `expect.poll ... .not.toBe('waiting')` "Timeout 60000ms exceeded while waiting on the predicate" at line 142. Backend log of that attempt: setup/complete 200, login 200, invitations/accept 200, refresh 401, login 200, status 200, then `POST /api/v1/auth/web-session/logout` 204. |
| list-a-recovery-acceptance: NOT_PROVEN: OQ-96-MASK ...; BP-IDENTITY-RECOVERY-001 ... | did not run (2) | Serial after the failure above. |
| full-admissions-academics: NOT_PROVEN: BP-REPORT-CARD-ISSUE-001 ... | (c) staging release gate, as in run 3 | `a disabled report card must not be issued` Expected `>= 400`, Received `200`. |
| full-school-ops-b: the seven conduct NOT_PROVEN journeys (BP-BLUEPRINT-0734/0741/0735/0743/0743-FINDING) | (c) staging release gate | The portal half passes (each conduct URL sends the administrator to the admin dashboard); the server half fails: `GET /disciplinary/conduct/cases answered 200 (no code)`. Feature 60: "the legacy /disciplinary/* routes stay denied by ReleaseAdmissionGuard in production"; this stack's gate only reports. |
| full-school-ops-b: the four transport NOT_PROVEN journeys (BP-TRANSPORT-ROUTE-001 x2, BP-TRANSPORT-ASSIGN-001 x2) | (c) staging release gate, first evaluation | `GET /transport/routes answered 200 (no code)` (2) and `GET /transport/assignments answered 200 (no code)` (2). In run 3 these never ran (sign-in budget). |
| full-school-ops-b: NOT_PROVEN: BP-ICT-SUPPORT-TICKET-001 ... | (c) staging release gate, first evaluation | `GET /it-support/tickets answered 200 (no code)`. |
| full-school-ops-b: BP-BLUEPRINT-0755-001: a physical count is recorded beside the ledger and opens a variance; the on-hand balance does not change | (b) first evaluation; not changed by this job | `getByRole('dialog', { name: 'Record count' })` Expected `hidden`, Received `visible`; the backend answered `POST /api/v1/assets/stores/counts` 403 "This kind of asset or stock is not enabled for your school.". Feature 58 keeps the asset and stock rows out of FIRST_SCHOOL_PORTAL_V1, so the positive title assumes a profile that admits the write. |
| full-tertiary-tvet: BP-UX-WORKFLOW-SURFACE-001 (feature 41 FR-010: not enabled "by a generic role label"): the generic school administrator label does not open the tertiary graduation, catalogue or offering publication screens | (a) portal, not fixed here | `/tertiary/graduation has no route owner for this label, so the portal must send the user to /admin/dashboard` Expected `"/admin/dashboard"`, Received `"/tertiary/graduation"`. The admin label's route table lists `/tertiary/graduation`, `/tertiary/offerings/publish`, `/tertiary/catalogue` (hooks/useCapabilities/roles-admin.ts:157-159); feature 41 FR-010: tertiary/TVET prototype screens "MUST NOT be enabled by navigation or by a generic role label". |

### Invitation acceptance: diagnosis

Batch 7 mounted `/identity/accept` outside the protected tree, but the invitee still landed on "Welcome back"
(run-104155 timed out; run-115240 with a 240 s test timeout failed exactly as run 3: heading
"Set your password and join" not found at line 125). Two portal causes:

1. Fixed in this job. A scratch Playwright probe (not committed) opening the setup link with a fake token on the
   deployed build, no credential, printed
   `navigations: /accept -> /accept -> /identity/accept -> /auth -> /auth` and `resp 401 GET
   /api/v1/organization/config/detailed`. The theme provider's tenant-config read is answered 401 for a signed-out
   visitor; after its one refresh it is a "terminal" 401, and `lib/auth/terminal-unauthorized-handler.ts` treated
   every terminal 401 as a revoked session and hard-redirected to `/auth`. In the build these runs used, the handler
   redirected only when a principal was signed in during the page's lifetime (a `signedInThisPage` latch).
   **Correction at integration (2026-11-27):** that latch is NOT what was merged. Dev already carried a verified
   rewrite of the handler (it keeps a `principalSeen` latch and exempts an anonymous visitor on a public route), so
   the merge keeps dev's handler and adds the missing route to its rules instead: `/identity/accept` is named in
   `PRE_PRINCIPAL_CEREMONY_PATHS` (`lib/auth/public-route-paths.ts`, commit `dcfd778bd7`). Runs 120146 and 120717
   below were built from the latch version, so the merged rule is proven by unit tests only and has NOT yet been run
   on staging; the next recorded run does that.
   Proven by `src/tests/lib/api/terminal-unauthorized-public-visitor.test.ts` (2 passed; with the guard removed, the
   visitor case fails). On the fixed build the invitee reaches the form and completes the ceremony on the server
   (run-120146: setup/complete 200, login 200, invitations/accept 200).
2. Open (not fixed; it is in the revoked-session purge path and needs its own review). After acceptance the
   pre-tenant session is refused (`POST /auth/web-session/refresh` 401, which the accept page anticipates:
   "Sessions minted before the tenant is bound are refused afterwards"), the page signs in again (login 200,
   status 200), and then `POST /auth/web-session/logout` 204 ends the new session, so the invitee ends on `/auth`.
   From the sequence, the logout is the terminal-401 cleanup of the refused pre-tenant session
   (`purgeRevokedSession` -> `webSessionLogout`), which completes after the rebind sign-in. This is an inference from
   the backend log order; no browser trace was read.

## Part 2: what the newly declared screens actually do

| Journey | Route and guard | Where the browser lands and why | Spec | Outcome |
|---|---|---|---|---|
| Counselling case screen (administrator) | `/portal/counseling/cases/:id`, ProtectedRoute capability check (`canAccessRoute`) | Admin dashboard: no role route table owns `/portal/counseling` | feature 10 Screen Requirements: "No screen is shown unless the operation is enabled by the release profile and the principal holds the capability."; FR-009: routes "MUST be absent from the production artifact" | Test corrected to the redirect; passes |
| My referrals (teacher) | `/portal/counseling/referrals/mine`, same guard | Teacher home | same | Test corrected; passes |
| Restricted welfare screen (teacher) | `/boarding/welfare`, RBACRoute | Teacher home | feature 06 Screen Requirements, Welfare: "restricted screen visible only to the welfare capability; never linked from the dashboard"; FR-010 | Test corrected; passes |
| Conduct case list, case tabs, protective measure, hearing checklist (administrator) | `/admin/conduct/*`, RBACRoute | Admin dashboard: no label owns the routes and no purpose grant source exists | feature 60 Release Status: "Disabled; routes absent or denied." | Tests corrected to NOT_PROVEN refusals; portal half passes, server half fails on the report-only gate (above) |
| Library catalogue (administrator) | `/library/catalogue`, admin label owns `/library` | Screen renders; the backend answers `404 LIBRARY_NOT_RELEASED`; the screen showed a generic "could not be loaded" error with a retry | feature 23: Catalogue states include "denied"; Release Status "Not listed: disabled" | Portal fixed (`lib/api/library/catalogue.ts` now maps the release-gate 404 to the denied state, as the other library screens already did); test is NOT_PROVEN and passes |

No seed change was needed: the fixtures the journeys name were all present. No backend change was made.

## Comparison with run 3 (dev c3097c1efd)

Regressions (passed in run 3, failed in a run-4 attempt):
- full-commercial-platform "NOT_PROVEN: BP-BLUEPRINT-0700-001 ... alumni manager and the alumni dashboard": failed in
  run-111655 (`getByText('Failed to load', { exact: true })` not found; the page showed heading "404", "Page not
  found"). Cause: Batch 7 made every alumni screen ABSENT from a release build (release-profile-routes.ts, citing
  feature 50). The test was updated to that decision and passed in run-120717. Product behaviour now matches the
  spec better than before.
- No other run-3 pass failed. full-admissions-academics' first attempt (run-105101) also failed
  "BP-ADMISSION-DECIDE-001 deny-by-default" at the first sign-in form (`locator.waitFor: Timeout 10000ms exceeded`,
  auth.fixture.ts:89); it passed in run-114440 after the fixture's 30 s change. Not counted as a regression.

Newly passing:
- full-school-ops-a: the three run-3 (b) failures (under corrected titles) and the seven former skips.
- full-school-ops-b: library catalogue, loan, return, asset handover and stock advisories (5; run 3 passed none).
- full-hr: the three payroll journeys (NOT_PROVEN titles, report-only answer).
- full-commercial-platform: "feature 93 alias: /settings/billing forwards to subscription billing and keeps its
  query" (run-3 regression; now records every committed URL and asserts the forward carried `upgrade=true`).
- full-tertiary-tvet: two DENY-PROPERTY journeys.

Newly declared: full-tertiary-tvet, three journeys (BP-UX-WORKFLOW-SURFACE-001), run without any tertiary seed value.
The tenant-gated tertiary journeys stay undeclared: the log still prints `NOT VERIFIED: list A journey "tertiary and
TVET" was not declared; missing: E2E_TERTIARY_TENANT`.

Renamed (run-3 failing title -> run-4 title): the three ops-a (b) journeys, the nine conduct and library journeys of
ops-b, the three payroll journeys, and the alumni journey, as listed above.

## Could not be run or not finished, and why

- Invitation acceptance and the two serial journeys after it: cause 2 above is open.
- No positive tertiary or TVET read journey: feature 41 FR-010 keeps those screens unavailable on this profile, and
  a success path needs a tertiary/TVET institution (feature 62 O-62-1: COLLEGE, POLYTECHNIC, TVET, UNIVERSITY), its
  programme, learner and a tertiary principal, under a profile that admits the operation. Missing seed keys:
  `E2E_TERTIARY_TENANT`, `E2E_TERTIARY_LEARNER_ID`, `E2E_TVET_PROGRAMME_ID`; the P7 seed was not extended because no
  profile would admit the read.
- full-hr admitted journeys, list-p3-guardian G-10 invitation: still undeclared for the reasons in run 3.
- Exploratory pre-runs on the c3097c1efd stack before Batch 7 (run-095401 to run-101555) were used to develop the
  changes and are not part of this record.
