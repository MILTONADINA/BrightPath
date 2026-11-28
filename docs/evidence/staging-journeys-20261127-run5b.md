# Local staging journeys, run 5b, on staging stack B at dev bd519a79fe (2026-11-27)

Local Docker staging only (stack B, compose project `bp-v1b-20261127`, origin `https://bp-staging-b.localhost:19443`),
synthetic seed only. No hosted Supabase, Vercel or provider was touched, and the first stack (`bp-v1-20261120-*`) was
not used. This is local journey evidence. It does not show release readiness or anything live.

Scope of this run: the listed journeys that no recorded run had executed, and the run-4 failures outside the list-A
files (`docs/evidence/staging-journeys-20261127-run4.md`). The list-A spec and helper files were run but not edited
(another job owns them on the first stack).

## Stack B commit and rebuild

- Stack B tree `~/Projects/BrightPath-runtime/work/staging-b-20261127`: `git fetch origin dev`, then
  `git merge --ff-only origin/dev`, from `f75ac4bce6` to `bd519a79fe` ("Merge pull request #812 from
  MILTONADINA/feature/batch13-journeys-run4-20261127"). That was the only git change in the stack B tree.
- New migrations: none (`git diff --name-only f75ac4bce6..bd519a79fe -- supabase/migrations` printed nothing). No
  `package.json` or lockfile changed. The diff touched only `apps/portal`, `docs` and `scripts/masterpiece`.
- Backend: `nice -n 10 docker compose build backend` printed `build_rc=0` and `Image
  brightpath-backend:selfhost-b-20261127 Built` in 35 s (every layer cached: no backend input changed). The image
  keeps its creation time `2026-11-27T22:09:41Z`, so `docker compose up --detach backend` (`up_rc=0`) kept the running
  container; `GET /api/v1/health` (stack B CA) answered 200. Before the build, `pgrep -f "playwright test"` printed 0;
  `pgrep -f playwright` printed 8, all `@playwright/mcp` servers (no journey).
- Portal under test: this job's worktree (branch `feature/journeys-b-unrun-20261127b`, base `bd519a79fe`), built by
  the runner and synced into stack B's `portal-dist` for every spec file. The build log's first line records it
  (`portal source: .../w-journeys-b-unrun-1127b (bd519a79fe, dirty files: N)`; N = 0 for the first file, then the
  changes below).

### Docker Desktop restart during the run (environment)

At `2026-11-28T00:25:39Z` every container of BOTH stacks restarted at the same instant (`docker inspect`
`StartedAt`, `RestartCount=0` for the backends). No command of this job touched Docker at that time; the cause is not
known. The first list-a-platform attempt (run-181730) was cut by it: the operator's TOTP verify never reached the
backend log, and the page showed "We could not confirm whether that worked." The file was run again (run-182740).
The host load average was 30 to 115 for the whole run (`uptime`), which is the likely cause of the slow builds and of the
timeouts recorded below (inferred, not proven).

## Runner change: session state kept out of the evidence directory

`~/Projects/BrightPath-runtime/staging-b/bin/run-journey-b.sh` passed the evidence directory itself to Playwright as
`--output`, and `e2e/session-state.ts` writes each principal's storage state (the HttpOnly web-session cookie) under
`<output>/.auth/`. No earlier stack B run had left one there (a `find` for `.auth` in the evidence directory printed nothing before
the change), but the next run with signed-in journeys would have. The runner now:

- gives Playwright a private `mktemp -d` output directory in the scratch area (mode 700, outside the evidence
  directory), and copies only the artifacts WITHOUT `.auth/` into `evidence/staging-b-20261127/artifacts-HHMMSS`
  (`rsync --exclude='.auth/'`); every completed run below printed `.auth entries in artifacts: 0`. The paths printed inside
  the run logs point at the private directory; the same artifacts are in `artifacts-HHMMSS`.
- builds the portal of `BP_PORTAL_CLONE` when it is set (default: the stack B tree) and syncs it into stack B's
  `portal-dist`, as the first stack's `run-listA-dev-v2.sh` did for run 4.

The runner is outside the repository; it is not part of this commit.

## Step 1: every listed journey accounted for

`npx playwright test --list` from `apps/portal`, with the same environment as the recorded runs (stack B's env.sh,
`E2E_LIST_A_JOURNEYS=true`, the runner's exports), before any change of this job: `Total: 294 tests in 60 files`.
The "60 files" count helper files that declare journeys for a spec (e.g. `list-a-academic.ts`). Grouped by the spec
file that declares them:

| Spec file | Tests | Kind (from its header and fixtures) | Executed by a recorded run before 5b |
|---|---|---|---|
| full-school-ops-a.spec.ts | 28 | staging journey (`declareListAJourney`, seeded principals) | yes: rerecord, run 3, run 4 |
| full-school-ops-b.spec.ts (conduct 7, transport 4, library 3, assets 3, ICT 1) | 18 | staging journey | yes: rerecord, run 3, run 4 |
| full-lms.spec.ts | 16 | staging journey (test-mode build) | yes: rerecord, run 3, run 4 |
| full-communication.spec.ts | 11 | staging journey | yes: rerecord, run 3, run 4 |
| full-commercial-platform.spec.ts | 11 | staging journey | yes: rerecord, run 3, run 4 |
| list-a-learners.spec.ts (+ list-a-academic 5, -people 2, -assessment 2, -sessions 1) | 11 | staging journey (list A) | yes: run 4 (list-a-academic earlier as its own file) |
| list-a-finance.spec.ts | 10 | staging journey (list A) | **no** |
| full-hr.spec.ts (full-hr-denial.ts) | 9 | staging journey | yes: rerecord, run 3, run 4 |
| list-p3-guardian.spec.ts | 8 | staging journey (test-mode build) | yes: rerecord, run 3, run 4 |
| full-admissions-academics.spec.ts | 7 | staging journey | yes: rerecord, run 3, run 4 |
| list-a-grades.spec.ts (+ list-a-teacher-grades 2) | 6 | staging journey (list A) | **no** |
| list-a-attendance.spec.ts (+ list-a-report-view 1, list-a-audit 1) | 6 | staging journey (list A) | **no** |
| list-a-platform.spec.ts | 5 | staging journey (list A) | **no** |
| full-tertiary-tvet.spec.ts | 3 | staging journey | yes: run 4 (declared 0 in rerecord and run 3) |
| list-a-recovery-acceptance.spec.ts | 3 | staging journey (list A) | yes: rerecord, run 3, run 4 (1 failed, 2 did not run each time) |
| list-a-identity.spec.ts | 3 | staging journey (list A) | **no** |
| list-a-finance-reports.spec.ts | 3 | staging journey (list A) | **no** |
| list-a-operator.spec.ts | 2 | staging journey (list A) | **no** |
| list-a-statement.spec.ts | 1 | staging journey (list A) | **no** |
| **Staging journeys** | **161** | | 125 executed by run 4; 36 in 8 files never executed |
| 30 gate [32] spec files (below) | 133 | gate [32]: local production build, own inventory `scripts/portal-e2e-manifest.mjs` | not a staging journey |
| **Listed** | **294** | | |

Gate [32] files (their test counts equal the manifest's, checked file by file): academic 4, accessibility 5,
attendance 4, auth-mfa-totp 4, auth-password-signin 3, auth-recovery 4, auth 11, bff-credential-canary 1,
communications 3, dashboard 3, fee-payment-flow 7, marketing-to-portal 5, multi-role-dashboard 10, navigation 4,
notifications 4, offline 1, onboarding 3, pwa-disabled 2, pwa-offline-boundary 2, role-boundary 5, security 21,
session-expiry 3, student-enrollment 8, tenant-isolation 3, ux-accessibility-critical-journeys 3,
ux-attendance-lowend-usability 2, ux-deployed-journey-synthetics 2, ux-effect-confirmation 2,
ux-release-gate-evidence 2, ux-responsive-layout 2. Their headers name the production preview or harness build
(`E2E_SERVE_BUILD`, `E2E_BFF_WEB_SESSION`, the UX harness) and none uses `declareListAJourney`. The manifest also
pins 5 tests of full-school-ops-a and 2 of full-commercial-platform (140 in all); those 7 are counted above with their
staging files.

The gap between the 294 listed and the 125 run 4 executed: 133 are gate [32] tests, which no staging record runs;
36 are the staging journeys of the eight list-A files marked **no**, which no record (rerecord 2026-11-26, run 3,
run 4) ran or named, and none of them states a reason for leaving them out. No listed journey was skipped with a
stated reason: run 4's 2 "did not run" are the serial journeys after the invitation acceptance failure.

Several journeys are declared only while their seeded fixture exists, so the listed count moves with the seed: after
this run's operator journey consumed its grantee, the list printed `Total: 292 tests in 59 files` (the two
list-a-operator journeys undeclared) until the seed fix below; after it, `Total: 294 tests in 60 files` again.

## Results table (final run per file)

| Spec file | Run log | Passed | Failed | Skipped | Did not run |
|---|---|---|---|---|---|
| e2e/list-a-finance.spec.ts | run-175639.log (first: run-174903, cut at test 4 by this job's tool timeout, not counted) | 10 | 0 | 0 | 0 |
| e2e/list-a-grades.spec.ts | run-194907.log (earlier: run-180137, 0/1/0/5; run-192644, 4/1/0/1, the run with the passes below) | 0 | 1 | 0 | 5 |
| e2e/list-a-attendance.spec.ts | run-180627.log | 5 | 1 | 0 | 0 |
| e2e/list-a-platform.spec.ts | run-182740.log (first: run-181730, 0/1/0/4, Docker restart) | 5 | 0 | 0 | 0 |
| e2e/list-a-identity.spec.ts | run-183657.log | 3 | 0 | 0 | 0 |
| e2e/list-a-finance-reports.spec.ts | run-184238.log | 3 | 0 | 0 | 0 |
| e2e/list-a-operator.spec.ts | run-194011.log (first: run-191450, 2/0/0/0) | 2 | 0 | 0 | 0 |
| e2e/list-a-statement.spec.ts | run-184546.log | 1 | 0 | 0 | 0 |
| **Never-run files, subtotal** | | **29** | **2** | **0** | **5** |
| e2e/full-school-ops-b.spec.ts | run-185054.log | 6 | 12 | 0 | 0 |
| e2e/full-admissions-academics.spec.ts | run-193303.log | 6 | 1 | 0 | 0 |
| e2e/full-tertiary-tvet.spec.ts | run-190802.log | 3 | 0 | 0 | 0 |
| e2e/full-commercial-platform.spec.ts | run-194538.log | 11 | 0 | 0 | 0 |
| **Total run 5b** | | **55** | **15** | **0** | **5** |

Logs and artifacts: `~/Projects/BrightPath-runtime/evidence/staging-b-20261127/` (`run-HHMMSS.log`,
`build-HHMMSS.log`, `artifacts-HHMMSS/`). One spec file at a time, one Playwright worker, TLS verification on
(the leaf SPKI pin of e2e/staging-tls.ts).

## Newly passing (exact titles; none had a recorded pass before)

### e2e/list-a-finance.spec.ts (run-175639)
- BP-FEE-POLICY-DRAFT-001: the finance preparer saves a new fee-policy draft on the fee-drafts screen and it is listed as draft revision 1
- BP-FEE-POLICY-PUBLISH-001: the preparer who drafted is refused publication of that draft (draft-edit authority alone never publishes)
- BP-FEE-POLICY-PUBLISH-001: a different finance approver opens the preparer's draft and publishes it as frozen version 1 (O-19-1)
- BP-INVOICE-ISSUE-001: the preparer opens the seeded published version from the fee-drafts screen and an issuance run completes with a result for every learner
- BP-FIN-MANUAL-SETTLEMENT-001: the preparer records a cash settlement for the seeded learner with the exact decimal amount and it links to allocation and reversal
- BP-PAYMENT-ALLOCATE-001: the preparer applies part of the recorded manual settlement to the learner's issued fee and the unapplied remainder falls by exactly that amount
- BP-FIN-CORRECTION-001: the preparer loads the recorded settlement and sends a credit correction for approval
- BP-FIN-CORRECTION-001: a different finance approver approves that correction from the approval queue
- BP-PAYMENT-REVERSAL-001: the preparer requests a reversal of the recorded settlement and nothing changes until it is decided
- BP-PAYMENT-REVERSAL-001: a different finance approver applies the requested reversal from the decision queue

### e2e/list-a-grades.spec.ts (run-192644)
- BP-GRADE-DRAFT-001: the teacher saves a draft score for every learner; each reads back as a pending draft
- BP-GRADE-SUBMIT-001: the teacher submits the drafts for review; every grade reads back submitted, not published
- BP-GRADE-APPROVE-001: admin approves the submitted grades under the configured policy; each reads back approved, not published
- BP-GRADE-PUBLISH-001: the approver publishes as the configured policy decides; it reads back in the Published tab

### e2e/list-a-attendance.spec.ts (run-180627)
- BP-ATTENDANCE-POLICY-001: admin drafts and publishes a policy; the published version reads back as current
- BP-ATTENDANCE-SESSION-001 / BP-ATTENDANCE-CAPTURE-001 / BP-ATTENDANCE-COMMIT-001: teacher opens the configured session, marks every learner and commits once
- BP-ATTENDANCE-PROJECTION-001: the committed session reads back closed with the committed marks after a reload
- BP-ATTENDANCE-CORRECT-001: teacher corrects one committed mark with a reason; the server appends version 2 and the projection reads back the corrected status
- NOT_PROVEN: BP-REPORT-VIEW-001 (GET /reports/:projection grants no report.view.* capability and registers no projection, so every projection answers 404): the school administrator reaches the projection view and receives the neutral not-available answer

### e2e/list-a-platform.spec.ts (run-182740)
- NOT_PROVEN: BP-TENANT-PROVISION-001 (no provider subject verifier is bound, so every request answers TENANT.PROVISION.VERIFIER_UNAVAILABLE); proven: the operator sends a complete provisioning request and the screen shows that refusal with nothing created
- BP-TENANT-RESTRICT-001: the platform operator restricts the synthetic school after the step-up ceremony, and the restriction reads back
- BP-TENANT-RESTRICT-001: the operator lifts that restriction under the step-up ceremony (answered afresh whenever the server asks again), and the lift reads back after reload
- NOT_PROVEN: BP-SAAS-ACTIVATE-001 (the offer catalogue read needs saas.catalog.manage, which no list A row grants, and no approved offer is seeded, so no terms can be chosen); proven: the operator reaches the tenant lifecycle screen, opens activation and cannot activate anything
- BP-OPS-SIGNAL-001: the operator is admitted to the signal read, and a journey with no approved inventory answers Not found, never healthy

### e2e/list-a-identity.spec.ts (run-183657)
- BP-IDENTITY-MFA-001: the enrolled administrator must answer the TOTP challenge; a wrong code is refused and a fresh one reaches the portal
- BP-GRANT-ISSUE-001 and BP-SESSION-ELEVATE-001: the grant is sent only after a password + TOTP step-up (a wrong code is refused) and reads back in the grant list
- BP-GRANT-REVOKE-001: the administrator revokes the grant with a reason; it reads back revoked and leaves the active list

### e2e/list-a-finance-reports.spec.ts (run-184238)
- BP-FEE-ITEM-001: the finance preparer creates an exactly scoped fee item as version 1 and supersedes it with version 2; version 1 stays listed as superseded
- BP-FIN-VIEW-001: the finance preparer views the settlement report as complete currency-grouped totals for one as-of cohort
- BP-FIN-VIEW-001: a different finance role (the approver) opens the same as-of report and it reconciles exactly to the preparer's cohort

### e2e/list-a-operator.spec.ts (run-191450, again run-194011 after the seed fix)
- BP-GRANT-ISSUE-001 (operator scope): the operator grants platform access after a password + TOTP step-up; the server answers an ... (full title in the run log)
- BP-GRANT-REVOKE-001 (operator scope): the operator removes that grant after a new step-up; a second removal is refused as already ... (full title in the run log)

### e2e/list-a-statement.spec.ts (run-184546)
- BP-STATEMENT-VIEW-001: the finance principal opens one learner statement and sees the per-currency account summary

### e2e/full-school-ops-b.spec.ts (run-185054), new title
- NOT_PROVEN: BP-BLUEPRINT-0755-001 recording a physical count beside the ledger and opening a variance (feature 59 Release Status: not in FIRST_SCHOOL_PORTAL_V1, "Disabled; routes absent or denied"). Proven here only: the server refuses the count of the seeded unclassified store item with 403 ASSET.CLASS.NOT_ENABLED, the dialog stays open with "This class is not enabled for your school.", and after a reload the on-hand balance is unchanged and no count is listed

### e2e/full-tertiary-tvet.spec.ts (run-190802), run-4 failure now passing
- BP-UX-WORKFLOW-SURFACE-001 (feature 41 FR-010: not enabled "by a generic role label"): the generic school administrator label does not open the tertiary graduation, catalogue or offering publication screens

Passing again as in run 4: ops-b library catalogue, loan and return, asset handover and stock advisories (5);
tertiary's two other FR-010 journeys (2); admissions' six titles (4 DENY-PROPERTY, 2 NOT_PROVEN);
full-commercial-platform's eleven titles of run 4 (run-194538, 11 passed). That file holds the signed-out journeys,
so it is also the first staging run of dev's merged `/identity/accept` public-route rule that run 4 could prove only by
unit tests (run-194538 was built from dev bd519a79fe plus this job's changes, none of which touches that rule).

## Changes made in this job (one commit)

1. Portal product defect, fixed (feature 41 FR-010). `src/hooks/useCapabilities/roles-admin.ts`: the generic `admin`
   label no longer lists `/tertiary/graduation`, `/tertiary/offerings/publish` and `/tertiary/catalogue`, and the
   generic `school_admin` label no longer lists `/tertiary/graduation`. FR-010: tertiary/TVET prototype screens "MUST
   stay unavailable at every authoritative boundary (UI, API, jobs) and MUST NOT be enabled by navigation or by a
   generic role label". `release-profile-routes.ts` was read and not changed: the requirement names the role label,
   and the tertiary routes stay mounted for the tertiary labels.
   Production route table (every label's `routes`, `ROLE_CAPABILITIES` of `capability-route-policy.ts`, 578 rows
   before) diffed before and after; the only change is the removal of exactly these four rows:
   `admin /tertiary/graduation`, `admin /tertiary/offerings/publish`, `admin /tertiary/catalogue`,
   `school_admin /tertiary/graduation`. The tertiary labels (registrar, vice_chancellor, deputy_vice_chancellor,
   dean, department_chair, program_coordinator, tvet_registrar, university_bursar) keep theirs. `exam_officer` still
   lists `/tertiary/graduation`; whether that school label is "generic" under FR-010 is not decided here (open
   question).
   Unit test `src/hooks/useCapabilities/tertiary-route-access.test.ts`: failed before the change
   (`admin must not own /tertiary/graduation`), passes after; the route-ownership suites still pass (5 files,
   100 tests). Staging: run-190802, the run-4 failure passes.
2. Test defect, fixed (`e2e/full-school-ops-b-assets.ts`). BP-BLUEPRINT-0755-001 was a positive title on a profile
   whose feature 59 Release Status reads "Not in list A, B or C of `FIRST_SCHOOL_PORTAL_V1` ... Disabled; routes
   absent or denied". Now a NOT_PROVEN refusal: the count is refused with 403 `ASSET.CLASS.NOT_ENABLED` (the seeded
   store item has no asset class, which fails closed in backend `asset-class-enablement.helper.ts`), the screen shows
   the refusal, and the on-hand balance and count list are unchanged after a reload. Not in the gate [32] manifest, so
   `scripts/portal-e2e-manifest.mjs` is unchanged.
3. Seed gaps, fixed (`deploy/selfhost/seed/`), same scripts for both stacks, no stack-specific value:
   - `e2e-principals.mjs`, grade assessment: the grades journeys consume the one seeded assessment (they write grade
     versions), and the fixture then dropped the key for good, so list-a-grades could run once per stack. The
     fixture now names the first unconsumed class 7B assessment of synthetic-seed.sql in a fixed order ((21, 7),
     (21, 9), (21, 11), (21, 8), (21, 10), (21, 12)). After run-180137 consumed (21, 7), the reseed named (21, 9)
     ("Synthetic Grade 7B English CAT 1"), which run-192644 used; after that run the reseed named (21, 11).
   - `e2e-principals.mjs`, platform grantee: a PLATFORM grant is revoked by a `platform_grant_revocations` fact and
     the grant row stays `ACTIVE` (backend `platform-grant-revoke.helper.ts`; `livePlatformRoleGrants` honours the
     revocation). The fixture ignored revocations, so once the operator journey had issued and revoked its grant,
     `E2E_PLATFORM_GRANTEE_ID` was dropped and both list-a-operator journeys went undeclared (list count 292).
     The fixture now treats a revoked grant as not live; list-a-operator passed again on the same stack (run-194011).
   - `e2e-principals-p7.mjs`, conduct hearing: the hearing is written once with `current_date` (ON CONFLICT DO
     NOTHING) and the fixture required `hearing_date >= current_date`, so from the day after the seed the key was
     dropped and the four conduct hearing journeys went undeclared (seen at the reseed of 2026-11-28 UTC). The journeys
     only open the checklist URL and assert the refusal, so the date predicate is removed.
   Reseed (BP_SEED_RESUME=grants, the README's command, run from a scratch copy of these four seed files so the stack
   B tree stays clean), five times, all rc=0: reseed 1 after the grade change (named (21, 9)); reseed 2 after the
   hearing change (`E2E_CONDUCT_HEARING_ID` back); reseed 3 straight after 2: `fixtures unchanged by reseed3`, seed
   log identical apart from timestamps, and the P7 SQL applied once more printed 21 `INSERT 0 0` and no ERROR;
   reseed 4 after the grantee change (`E2E_PLATFORM_GRANTEE_ID` back, grades now (21, 11)); reseed 5 straight after
   4: `fixtures unchanged by reseed5`, `row counts unchanged by reseed5` (grade_versions, disciplinary_hearings,
   assessments, access_grants, platform_grant_revocations, student_enrollments: `84|1|18|8|1|63` before and after),
   seed log identical apart from timestamps. `e2e-fixtures.local.env` was set back to mode 600 after each reseed.

No backend change. No list-A file was edited.

## Checks run on the final tree

- `pnpm --filter @brightpath/portal test -- --run` on the new tertiary route test and the four route-ownership suites:
  `Test Files  5 passed (5)`, `Tests  100 passed (100)`.
- `npx tsc --noEmit -p apps/portal/tsconfig.e2e.json`: rc 0. `pnpm run typecheck` (portal ratchet): `portal typecheck:
  0 errors (baseline 0, syntax-class 0)`, `PASS`.
- `eslint --max-warnings=0 --no-warn-ignored` on the three changed portal files: rc 0. `node --check` on both seed
  modules: ok.
- `npx playwright test --list` (stack B environment): `Total: 294 tests in 60 files`, as before; the only difference
  in the list is the renamed stock count title.
- `node scripts/check-cross-surface-source-proofs.mjs`: `PASS`. `node scripts/check-behavioural-proofs.mjs`: `PASS`.

## Failures, with class and evidence

| Spec / test | Class | Evidence |
|---|---|---|
| full-school-ops-b: conduct NOT_PROVEN journeys 1-5 and 7 (BP-BLUEPRINT-0734/0741/0735/0743/0743-FINDING) | backend: stack gate only reports; finding, not patched | Portal half passes (each URL sends the administrator to the admin dashboard). Server half: `GET /disciplinary/conduct/cases answered 200 (no code)` (trace: 200, 103-byte body). Feature 60 Release Status: "Disabled; routes absent or denied". Backend boot log: `catalogue_unmapped_binding_total=3122 (report-only outside the release artifact)`. `not-proven-refusal.ts` states that a report-only runtime fails this assertion and that this is the finding. |
| full-school-ops-b: conduct journey 6 (BP-BLUEPRINT-0743-001 "an accessible notice satisfies notice only ...") | environment (host load) | `Fixture "seededAdminPage" timeout of 75000ms exceeded during setup`: the restored session was refused, the fresh sign-in reached `/auth/mfa` but the two-step region did not render within 30 s (load average 115 at 19:02 CST). The server half would fail as for 1-5. |
| full-school-ops-b: transport NOT_PROVEN journeys (BP-TRANSPORT-ROUTE-001 x2, BP-TRANSPORT-ASSIGN-001 x2) | backend: report-only gate; finding | `GET /transport/routes answered 200 (no code)` (2), `GET /transport/assignments answered 200 (no code)` (2). Feature 38: no transport row is in FIRST_SCHOOL_PORTAL_V1. |
| full-school-ops-b: NOT_PROVEN: BP-ICT-SUPPORT-TICKET-001 | backend: report-only gate; finding | `GET /it-support/tickets answered 200 (no code)`. Feature 20 FR-005: no BP-ICT row is enabled by FIRST_SCHOOL_PORTAL_V1. |
| full-admissions-academics: NOT_PROVEN: BP-REPORT-CARD-ISSUE-001 ... | backend: report-only gate; finding (as runs 3 and 4) | `a disabled report card must not be issued` Expected `>= 400`, Received `200`; backend log `GET /api/v1/report-cards/student/:studentId 200`. The spec header: report-card issue is disabled in the profile and the legacy generator screen is still mounted. |
| list-a-attendance: BP-AUDIT-SEARCH-001 (reads BP-AUDIT-WRITE-001 facts): a protected mutation made in the portal is findable in the school audit search | backend behaviour; finding, not patched | The draft was saved (`POST /attendance/policies 201` at 00:10:21Z) and the search sent `GET /audit/search?created_from=2026-11-28T00:08:00.000Z&limit=25` (200), but the screen showed the empty state. `public.audit_logs` held no `attendance.*` row at all in that window (the only actions were finance, grade drafts and `audit.search`, the last with `school_id` NULL). The journey assumes an attendance-policy draft writes an audit fact; the backend writes none. I found no spec line that decides whether a policy DRAFT is an audited mutation, so this is recorded, not guessed. |
| list-a-grades: BP-GRADE-CORRECT-001: a reasoned correction re-enters the configured review, keeps the prior version, and is re-published only after approval | environment (host load), not settled | `Test timeout of 30000ms exceeded` while re-publishing (`page.goto: Target page, context or browser has been closed`, list-a-grades.spec.ts:265 via publishCurrent). The correction and approval steps before it ran. Not rerun: see "Not finished". |
| list-a-grades: BP-GRADE-WITHDRAW-001 | did not run | Serial after the failure above. |
| list-a-grades (run-180137 and the final run-194907): BP-GRADE-DRAFT-001, then 5 did not run | environment (host load) | Both times all 20 drafts were saved (20 DRAFT grade_versions rows per assessment), then the re-read after the reload missed the 30 s test timeout (run-180137: the page stayed on "Loading..."; run-194907: "the seeded assessment must have a roster", the table rendered just after). It passed in run-192644 (19.8 s). run-180137 consumed assessment (21, 7), which led to the seed fix above. |

## Totals

- Run 5b, final run per file: 55 passed, 15 failed, 0 skipped, 5 did not run, of 75 journeys in 12 spec files.
- The 36 never-executed staging journeys: 35 were executed here (all 8 files ran); 33 have a recorded pass in this record
  (list-a-grades' four in run-192644); BP-AUDIT-SEARCH-001 and BP-GRADE-CORRECT-001 failed and BP-GRADE-WITHDRAW-001
  never ran (serial after the correction).
- Listed journeys with a recorded pass in any run (staging records only; gate [32] has its own reports):
  run 4's 107, plus the 33 never-run journeys that passed here, plus 2 run-4 failures that pass now (the tertiary
  generic-label journey and the renamed stock count journey) = **142 of the 161 staging journeys** (of 294 listed).
  The other 19 staging journeys: 12 ops-b and 1 admissions report-only gate findings, the audit search finding,
  the grade correction and withdrawal, and list-a-recovery-acceptance's 3 (owned by the list-A job).

## Not run here, not finished, and why

- list-a-recovery-acceptance.spec.ts: executed by every earlier record; its open cause (the invitation acceptance)
  belongs to the job on the first stack, so it was not run on stack B.
- The gated tertiary journeys ("tertiary and TVET", "TVET competency completion") stay undeclared. Feature 41
  FR-010 keeps the tertiary/TVET screens unavailable on this profile and feature 62 admits only a primary/secondary
  day school, so no profile admits the reads these journeys would open; a tertiary seed would only declare journeys
  that FR-010 says must not reach their screens. The seed was not extended for them.
- list-a-grades BP-GRADE-CORRECT-001 and -WITHDRAW-001: not settled. The last attempt (run-194907, on assessment
  (21, 11)) failed earlier, at the same step as run-180137: the 20 drafts were saved (20 DRAFT rows), and the
  re-read after the reload rendered the "Grade drafts" table only after the 30 s test timeout (the error context shows
  the table). In run-192644 the same journey took 19.8 s. This is host load on a 30 s test budget, not a product
  answer; the next reseed names assessment (21, 8) for another run on a less loaded host.
- The other undeclared list-A journeys (HR admitted journeys, withdrawal, single learner onboarding, operator
  signals, P3 G-10) are unchanged from run 4 and were not part of this task.

## Independent verification (2026-11-27, separate clone, no journey run, neither stack touched)

Recount from the raw logs (`✓`/`✘`/`-` result lines and Playwright summary lines; a scratch parser, not committed):

- Final run per file, as the results table names them: 55 passed, 15 failed, 0 skipped, 5 did not run. Confirmed.
- Run 4's eleven final logs in `evidence/listA-20261123/`: 107 passed, 16 failed, 2 did not run (125 executed). Confirmed.
- The 36 never-run journeys: 33 have a `✓` line in a named stack B run (finance 10 in run-174903/175639,
  grades 4 in run-192644, attendance 5 in run-180627, platform 5 in run-182740, identity 3 in run-183657, finance
  reports 3 in run-184238, operator 2 in run-191450, statement 1 in run-184546). Confirmed; none is missing a line.
- 142 of 161: run 4's 107, the 33, the stock count journey (run-185054) and the generic-label tertiary journey
  (run-190802). Confirmed. The 133 gate [32] tests were reproduced file by file from `--list` in this clone; the
  total of 294 was not (without the seeded credentials and fixtures, which this clone does not hold, `--list`
  declares 135 tests in 31 files).
- Not in the record: `run-163143.log` (an earlier stack B run at `f75ac4bce6`, 12 passed) holds a pass of
  `BP-PROGRESSION-WITHDRAW-001`, which the list above calls undeclared. It is outside the 294 listed (its fixture
  was consumed), so it does not change 142 of 161.
- The five reseeds ("fixtures unchanged by reseed3/5", the row counts) have no retained log in the evidence
  directory; they are the builder's statement only.

Corrections to the reading above:

1. Report-only gate failures (conduct, transport, ICT, report card). These are not backend defects of the release
   artifact. `ReleaseOperationGuard` is report-only by design when `NODE_ENV` is development or test
   (`backend/src/common/guards/release-operation.guard.ts:37-39`, `:114`), and the staging compose file sets
   `NODE_ENV: development` (`deploy/selfhost/docker-compose.staging.yml:61`); in a release runtime
   `ReleaseAdmissionGuard` refuses every unadmitted product route. So feature 60 (Release Status, Release-profile
   gating), feature 20 FR-005, feature 38 and OWNER-EXPORT-001 (`BP-REPORT-CARD-ISSUE-001`) are not shown violated by
   these runs; this stack cannot prove the server half of those NOT_PROVEN titles at all. The conduct case list also
   returns rows only from purpose grants (`conduct-case-list.controller.ts`), so its 200 discloses no case.
2. Audit search. Real: `AttendancePolicyService.createDraft` (`backend/src/attendance/attendance-policy.service.ts`)
   inserts the draft row and writes no audit fact. `BP-AUDIT-WRITE-001` is list A (feature 78) and sibling features
   state it as "Every protected mutation MUST write its audit fact atomically" (e.g. feature 19 FR-004), but feature
   31, which owns `BP-ATTENDANCE-POLICY-001`, carries no `BP-AUDIT-WRITE-001` clause, and no spec found says whether a
   policy draft is a protected mutation. Open, as the builder recorded.
3. Feature 41 FR-010 reaches further than the label fix. FR-010 says tertiary/TVET prototype screens "MUST stay
   unavailable at every authoritative boundary (UI, API, jobs)" and appear only when admitted for the profile; it
   does not define "generic role label". After this commit `exam_officer` (`roles-academic.ts:38`) and
   `university_bursar` still own `/tertiary/graduation`, the tertiary labels own the tertiary screens, and
   `release-profile-routes.ts` lists no tertiary path ABSENT. The unit test's second case asserts that the registrar
   keeps those screens, which FR-010 does not require for `FIRST_SCHOOL_PORTAL_V1`. Open question for the owner.
4. Stock count NOT_PROVEN. The title is honest about what is proven. The refusal shown is the per-class gate
   (`ASSET.CLASS.NOT_ENABLED`, because the seeded item has no class), not the release-status denial feature 59
   names ("Disabled; routes absent or denied"); the stock screen itself is still mounted for the `admin` label.
5. Spec assertions weaker than their titles: `BP-PAYMENT-REVERSAL-001` (request) does not assert that "nothing
   changes until it is decided" (no balance read); `BP-STATEMENT-VIEW-001` asserts the summary labels, not an
   amount. Both still read server state; neither is a render-only pass.

Verifier's numbers: 33 of the 36 never-run journeys and 142 of the 161 staging journeys have a recorded pass.

## Correction after review (2026-11-28, 01:17 CST): the stock count journey, and the count of 142

A review comment on the pull request pointed out that the stock count journey asserted "no count is listed" right
after switching tabs, before the count list had been read. It was right, and worse than a timing gap: on stack B the
list read itself is refused (`GET .../counts` answers 403 `AUTH.ROLE.INSUFFICIENT`, run-011501 and run-011604), so the
tab never shows a table and the old assertion held without observing anything. Its pass in run-185054 was vacuous.

The journey now asserts what can be observed (commit below, stack B run-011651: 1 passed): the count is refused with
403 `ASSET.CLASS.NOT_ENABLED`, the dialog shows the refusal, the on-hand balance is unchanged after a reload, the
list read is refused by the server with 403 `AUTH.ROLE.INSUFFICIENT`, and the tab shows no table. Whether a count row
exists server-side is not something this journey can see.

Effect on the totals: the journey is titled NOT_PROVEN and proves a refusal, not the requirement, so it does not
count as a staging journey with a recorded pass. **141 of the 161 staging journeys have a recorded pass** (run 4's 107,
the 33 never-run journeys that passed on stack B, and the generic-label tertiary journey), not 142.

Also noted for a backend check: the list read's refusal carries `AUTH.ROLE.INSUFFICIENT`, while the role-refusal rule
(INV-AUTHZ-048) names `OPERATION.NOT_PERMITTED` as the registered code.
