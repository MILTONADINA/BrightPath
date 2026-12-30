# School-day build disposition — 2026-12-22

Current continuation: see "Round 2 implementation and evidence" below. The
predecessor handoff retained in the next sections describes commit 4193caf202,
not the current implementation. Overall disposition remains PARTIAL: client
work and a shared tenancy-triage citation update are outside this lane.

## Round 3 — clauses, criteria and the missing parts

Clauses written for behaviour that had none: DLP-1 to DLP-8 in
features/feature-43-work-and-leave.md (BP-EMPLOYMENT-LEAVE-001) and PEC-1 to
PEC-3 in features/feature-87-tertiary-examination.md (the `exams` module; no
feature spec owned practice tests). The numbered criteria, their tests and the
failing and passing lines are in module-build-school-day-r3-report.json. Round 3
also built queue paging (`limit`, `cursor`) and declared the refusals on the
routes. Owner-held and not written: practice content jurisdiction and
curriculum, supplier, content rights.

## Predecessor handoff (historical)

Verdict: PARTIAL. This is a source-trace and authorization-boundary handoff, not a lifecycle implementation or release receipt. No lifecycle, endpoint, DTO, Prisma query, migration, mapping, catalogue entry, port or module registration was added. The six jobs were reviewed in their assigned order. None is claimed built.

## Decision applied

The supplied decision page is `/Users/milton/Library/Application Support/BrightPath/tools/session-20261127/relaunch-20261206-2135/notes/module-pages/school-day-20261222.md` (sections 4–7, lines 38–64). Its choices explicitly reject independent legacy CRUD producers. The worker prompt lines 49–50 exclude picks that move/rewrite existing records; standing answer A5 at lines 263–266 also excludes mapping/importing existing rows. This handoff does not treat acceptance of the engineering recommendation as authorization to perform its excluded identity reconciliation.

A2 is settled: institutions name approvers; neither a principal/administrator title nor department membership grants approval. No job is withheld merely because the institution must name approvers. No policy values, content supplier, jurisdiction, consent or legacy identity equivalences were invented.

Requirement context read: BLUEPRINT.md:4320–4379 (scoped registration snapshots and versioned transitions), features/feature-88-tertiary-registration.md:113–129, features/feature-03-activities.md:77–92, features/feature-43-work-and-leave.md:104–115. These do not authorize replacing the selected governed producers with legacy-table writers.

## Ordered job disposition

### J086 — course_enrollments

Not built: registration-to-section compatibility reconciliation is excluded by the explicit existing-record mapping boundary.

Observed reader: backend/src/timetable/timetable-version-projection.helper.ts:11–21 reads legacy section registrations. The model at backend/prisma/schema.prisma:2640–2663 holds section_id/student_id and historical grade fields, not a mapped alias of the governed registration aggregate. Governed producer: backend/src/university/university-registration-outcome.helper.ts:253–292 creates tertiary_registration_aggregates, tertiary_course_reservations and tertiary_registration_course_outcomes. The period writer at backend/src/university/university-academic-period.service.ts:109–150 appends explicit period versions.

What would be mapped: existing course_enrollments.section_id/student_id and course_sections identities to exact governed offering, learner, period, aggregate and reservation identities. Historical grades/credit consequences must not be inferred. No rows were mapped or moved. A fresh legacy-table writer would create the second membership authority that decision section 4 rejects.

Tests/proof: no changed runtime path; no new passing-test or mutation claim. The compatibility acceptance cases remain unimplemented.

### J089 — kcpe_prep_modules

Not built: decision section 6 is owner-gated for jurisdiction/curriculum, accountable supplier and content rights; this is not merely an undecided approver question.

Observed reader: backend/src/exams/practice-tests.service.ts:37–65 reads active tenant catalogue rows; its "seeded" comment at :17 is not provenance evidence. backend/src/exams/exam-timetable-slots.controller.ts:114–122 delegates to that reader. backend/prisma/schema.prisma:4182–4199 has content/questions but no attributable supplier, rights or curriculum-version lifecycle.

No ingestion, correction or retirement operation was invented. No owner-gated content was supplied.

Remaining refusal work: no new module-specific owner-scope refusal or client unavailable-state rendering was implemented. The existing release guard is containment only, not evidence that development/test catalogue calls refuse: backend/src/common/guards/release-admission.guard.ts:86–95 explicitly permits ordinary development/test traffic absent disabled-operation metadata. Existing release denial helpers include RELEASE.OPERATION.DISABLED (:90) and RELEASE_AUTHORITY_UNAVAILABLE (backend/src/common/guards/preprincipal-unavailable.helper.ts:4–11); this job did not newly bind either to the catalogue route. This limitation prevents a DONE verdict.

Tests/proof: no changed runtime path; no new passing-test or mutation claim. An owner decision and a separately scoped server/client refusal change remain.

### J095 — sports_team_members

Not built: team-to-activity reconciliation of existing roster identities is excluded.

Observed reader: backend/src/activities/activities-sports.service.ts:11–39 counts/lists legacy team members. Its team writer at :61 creates sports_teams, not membership. Governed producer: backend/src/activities/activities-records.service.ts:47–64 checks eligibility, consent and custody; :83–98 writes activity_participation_records. The sports membership model at backend/prisma/schema.prisma:6222–6241 holds team/student identity and status, not consent/custody/period provenance.

What would be mapped: existing sports_teams ids to activity ids and sports_team_members team/student/join/status history to governed learner/period participation and its current consent/custody references. No historical consent may be fabricated. No rows were mapped, imported, enrolled or withdrawn. No second roster writer was added.

Tests/proof: no changed runtime path; governed participation implementation was inspected, not re-certified. Mapping/projection acceptance remains unimplemented.

### J096 — staff_departments

Not built: retained legacy department join/leave identity reconciliation is excluded.

Observed consumers: backend/src/departments/department-delete-guard.ts:44–48 counts active join rows; backend/src/departments/departments-stats.helper.ts:34–47 also counts staff.department separately. backend/src/hod/hod-department-staff.service.ts:44–47 documents UUID/name compatibility in staff.department. backend/prisma/schema.prisma:6357–6374 retains joined_at/left_at and unique staff/department identities. These are distinct representations, not evidence that a new dashboard-local CRUD producer is appropriate.

What would be reconciled: staff_departments staff/department identities and joined_at/left_at history against staff.department UUID/name representations and the governed staffing owner. No duplicate memberships were collapsed; no history was closed, rewritten or imported. backend/src/departments/department-family-boundary.helper.ts:7–13 and :61–64 preserve the fact-versus-authority distinction.

Tests/proof: no changed runtime path; no new passing-test or mutation claim. Owner identity compatibility and dashboard projection remain unimplemented.

### J097 — staff_leave_requests

Not built: a new legacy leave writer would contradict the chosen work-and-leave owner; rewriting/importing remaining legacy rows is excluded. A canonical lifecycle already exists, so absence of a writer to the legacy table is not absence of a leave product creator.

Observed stale consumers: backend/src/principal/principal-approvals-list.service.ts:89–115 and backend/src/principal/principal-approvals.service.ts:85 read staff_leave_requests. Existing governed route: backend/src/staff/leave/leave.controller.ts:73–83 delegates creation; backend/src/staff/work-leave/work-leave-leave-request.helper.ts:79–92 refuses without effective policy, and :114–140 creates leave_requests with separate evidence.

Important predecessor evidence: supabase/migrations/20261110124532_43_work_and_leave_legacy_backfill.sql:29–65 already defines an idempotent LEGACY import, preserving eligible legacy ids and intentionally not copying protected free-text/supporting URLs (comments :7–21). This is source evidence only: no migration was applied and no local/hosted data was inspected. It neither establishes every row was imported nor authorizes re-running/mending the import.

What would be reconciled: legacy staff_leave_requests ids/statuses against existing leave_requests LEGACY/native provenance and policy versions; principal dashboard counts and minimum-necessary views must then read the governed source through its authority boundary. No new policy or import was inferred; no protected reason was copied into another view. A read-only native projection could be a separately specified follow-up without moving records; it is not implemented here.

Tests/proof: no changed runtime path; no persistence or migration proof claimed. Existing canonical leave lifecycle was traced, not re-certified.

### J107 — staff_subject_assignments

Not built: legacy subject/class/year-to-effective-assignment compatibility mapping is excluded.

Observed reader: backend/src/hod/hod-department-staff.service.ts:73–112 exhausts legacy assignment pages. backend/prisma/schema.prisma:8910–8931 has subject_id/class_id/academic_year_id; these are not aliases of academic_assignment_versions' cohort_version_id, subject_code and effective window. Existing governed writer: backend/src/academic-versions/academic-assignment-version-write.helper.ts:58–93 writes published effective assignment versions. A sibling staff writer found at backend/src/staff/staff-assignments.service.ts:72 writes subject_assignments, not staff_subject_assignments; name similarity does not supply the identity mapping.

What would be mapped: existing staff_subject_assignments staff/subject/class/year identities to governed staff, published cohort versions, subject codes and effective academic windows. No historical dates or publication status were inferred and no legacy row was rewritten. Dashboard-local assignment creation was not introduced.

Tests/proof: no changed runtime path; no new passing-test or mutation claim. Compatibility projection acceptance remains unimplemented.

## Source-trace coverage and limits

Searches used whole-word names across the repository, then inspected relevant model definitions, readers, owner writers and migration references. The six Prisma models have their literal names and public schema, not @@map aliases. Searches of backend/prisma/seed.ts, supabase/seed.sql and supabase/functions returned no exact-name matches. Scripts references included inventories, historical campaign records and the leave-backfill contract test, not evidence of a configured runtime producer. Migration references included DDL/RLS/indexes, updated_at triggers, HOD scope reads and the explicit leave backfill above.

These negative repository searches do not prove absence of externally provisioned records, an untracked importer, or live data. No hosted database, secrets, application .env file, provider account or production runtime was inspected. No claim of complete external provenance is made.

## Verification executed in this session

1. CI=true timeout 300 pnpm install --frozen-lockfile --prefer-offline
   - Output: `Lockfile is up to date, resolution step is skipped`
   - Last line: `Done in 1m 29.9s`
2. python3 "$HOME/Library/Application Support/BrightPath/tools/workers/mem-guard.py" --wait 600
   - Result: `OK level=1 swap_rate=0p/s available=70.6GB swap_used=0.0GB`
3. nice -n 10 node scripts/check-backend-jest-mount-scope.mjs
   - Last line: `PASS: 7071 backend jest specs read only inside backend/ (INV-VERIFY-097)`
4. nice -n 10 node --test scripts/script-tests-registered.test.mjs
   - Result lines: `ℹ tests 15`, `ℹ pass 15`, `ℹ fail 0`
   - Last line: `ℹ duration_ms 434.970458`

These are repository hygiene checks, not proof of the six unimplemented lifecycle outcomes. No backend module source was changed, so touched-source coverage comparison, module regression runs, changed-line coverage, real persistence replay and break-and-restore proof are not applicable to this documentation-only diff. No whole backend suite, whole-project type check, Docker operation, stack reset, migration application or catalogue generator was run.

## LESSONS

- Audit-name fallacy | did not create a second legacy leave writer | audit candidate J097 targets staff_leave_requests, while backend/src/staff/work-leave/work-leave-leave-request.helper.ts:114 targets the governed leave_requests owner | first trace exact model and writer plus migration identity history | source inspection found the canonical creator and existing LEGACY backfill; no executable class check was added and no mutation proof is claimed.
- Large JSON read truncation | re-read the audit jobs in paginated file-tool chunks before parsing | file-tool response stopped inside a JSON value at line 2000 | concatenate all source pages before parsing | initial JSONDecodeError was followed by successful parsed J086/J089/J095/J096/J097/J107 output. No repository tool was changed.
- Ephemeral tool-kernel state | re-imported file helpers after kernel eviction | execution environment explicitly reported state_lost | each resumed code call must import its own dependencies | NameError was followed by successful schema and migration source-trace output. No product runtime was changed.

## Structured handoff

```json
{
  "verdict": "PARTIAL",
  "jobs_built": [],
  "rows_not_built": [
    {"id":"J086","why":"Selected compatibility path requires excluded existing registration/section identity mapping; no independent legacy lifecycle added."},
    {"id":"J089","why":"Owner must select content scope, supplier and rights; no ingestion or new module-specific unavailable response implemented."},
    {"id":"J095","why":"Selected projection depends on excluded existing team/roster to governed activity/participation identity reconciliation."},
    {"id":"J096","why":"Selected projection depends on excluded existing staff department UUID/name and join/leave history reconciliation."},
    {"id":"J097","why":"Governed leave creator and LEGACY import already exist; no parallel legacy writer, further import or dashboard compatibility projection implemented."},
    {"id":"J107","why":"Selected projection depends on excluded existing subject/class/year to immutable effective assignment mapping."}
  ],
  "catalogue_entries_needed": [],
  "module_registration_needed": [],
  "migrations": [],
  "ports": [],
  "follow_ups": [
    "Obtain explicit authority for the exact legacy identity reconciliation listed per job, without inferring current data, dates, policies or consent.",
    "For J089 obtain owner content-scope/supplier/rights disposition; scope an explicit stable server refusal plus portal/native unavailable-state handoff while content remains deferred.",
    "Specify read-only governed-source projections independently where they need no legacy-row mapping; do not interpret this report as proving every projection requires a data rewrite.",
    "Catalogue and generate any subsequently approved public operation through the shared owners; keep it refused until admitted.",
    "Run real persistence, behavioral, module coverage and mutation proofs against an actual authorized implementation; this report is not their substitute."
  ]
}
```

## Round 2 implementation and evidence

Base: 4193caf202722f64befa502726c437c9b1361a8e. The continuation prompt explicitly
defers J086/J095/J096/J107 identity reconciliation, authorizes only J089 refusal
pending content-scope/supplier/rights decisions, and authorizes J097 governed
dashboard reads without importing legacy rows. These instructions supersede
the predecessor's need to ask about those boundaries.

### Ordered disposition

1. J086 — NOT BUILT. Existing section/student registrations and course-section
   identities would need mapping to governed offering/learner/period/aggregate/
   reservation identities. Supervisor reconciliation remains required. No
   second course_enrollments writer, row mapping or migration was introduced.
2. J089 — backend refusal BUILT; client unavailable-state work OUT OF LANE.
   practice-tests.service.ts now refuses owner-gated content in development as
   well as release, without querying kcpe_prep_modules. The sibling result
   submission retains caller/student/school validation and refuses rather than
   saving a result for this unavailable offering. Both paths use
   practice-catalogue-refusal.helper.ts and HTTP 503 with stable code
   EXAMS.PRACTICE_CATALOGUE.NOT_AVAILABLE and a displayable explanation.
   No supplier, curriculum, question, difficulty default or rights fact is
   invented. Existing catalogue/result rows are neither rewritten nor deleted.
3. J095 — NOT BUILT. Existing sports-team ids and team/student/join/status
   history require an explicit team/activity and participation identity map,
   preserving current consent/custody evidence. Supervisor first; no roster
   writer, migration, import or inferred historic consent was added.
4. J096 — NOT BUILT. Existing staff_departments UUID/name and joined_at/left_at
   representations require retained-history reconciliation with the staffing
   owner. Supervisor first; no join/leave history was moved or rewritten.
5. J097 — governed backend dashboard projection BUILT. The list and standalone/
   aggregate counts use leave_requests, not staff_leave_requests. Shared filters
   require NATIVE provenance, a non-null pinned policy version, REQUESTED or
   APPEALED state, tenant and explicitly granted school scope. No LEGACY backfill
   is run or repaired, and no legacy row is imported. Existing policy-bound
   records are read without reevaluating them against a later policy (A1/A4).
   Managed responses retain the existing wire shape but project category as
   leave_type and deliberately redact reason to the empty string; restricted
   reason/evidence/type-code fields are absent from the database select.
   Names are looked up under tenant, school, staff id and live-staff predicates;
   missing staff/profile remains null. The list is deterministically capped at
   100. Count uses the identical governed predicate rather than counting this
   capped page. Missing/revoked authority is a 403, never an all-clear queue.
   A profile-tenant change between aggregate scope resolutions refuses before
   count queries. Neither read grants nor dashboard visibility approve leave.
6. J107 — NOT BUILT. Existing staff/subject/class/year assignments would need
   mapping to published cohort versions, subject codes and effective academic
   windows. Supervisor first; no parallel assignment writer or guessed dates.

### Existing patterns reused and boundary limits

- BLUEPRINT.md:1885–1909 and feature-43-work-and-leave.md:114–115 govern
  labour-policy binding and minimum-necessary manager reads. This is not an
  activation of the employment feature or a new labour-policy value.
- backend/src/staff/work-leave/work-leave-leave-request.helper.ts:173–224 is the
  governed scoped read pattern; common/graph-work-and-leave-policy-helper.ts:
  257–290 excludes protected manager details. The compatibility dashboard
  retains its existing response schema rather than changing shared DTOs.
- backend/src/common/capabilities/work-and-leave.capabilities.ts:44–62 is the
  existing capability port and deny-all binding. A2 is applied via that port,
  not role labels, administrator rank or self-appointment. Both dashboard
  services optionally inject WORK_LEAVE_GRANTS and otherwise use the existing
  DENY_ALL_WORK_LEAVE_GRANTS. No new issuer, approval power or grant family was
  invented. The shared grant builder must bind the real source into PrincipalModule.
- backend/src/grades/grades-current-student.helper.ts:4–13 supplies the existing
  caller-profile tenant resolver; its generic identity lookup is reused instead
  of creating another unscoped identity-query occurrence.
- Existing controllers/DTOs and their release metadata were not edited; no new
  route was registered, no release catalogue was changed, and generated files
  were not written. No release-readiness or whole-backend receipt is claimed.
- This round adds no database write or schema change. It removes the practice
  result success write. Migration-chain write replay and the real-Postgres
  schema regression are therefore not applicable to this source-only read/
  refusal change; mocked Prisma transport tests are not real database receipts.

### Behavioral tests and break/restore proof

J089 tests: practice-tests.service.spec.ts, practice-test-results.service.spec.ts,
practice-catalogue-refusal.transport.spec.ts, and the revised own-school case in
exams-operations-cross-school.spec.ts. They assert populated/empty/retry refusal,
caller and student scope, no content read or result write, and the exact HTTP
503 body through the real controller/service with authentication transport doubles.

J097 tests: principal-approvals-list.service.spec.ts,
principal-approvals.service.spec.ts, principal-approvals-scoped-counts.spec.ts and
principal-leave-projection.helper.spec.ts. They assert governed count/list
predicates, named-reader scope, redaction, empty results, missing profiles/staff,
default denial, provider outage propagation, tenant-change refusal and exact
HTTP serialization followed by grant revocation and a refused retry. Transport
authentication is doubled; no real provider/browser journey is claimed.

Mutation command M1 (both refusal guards removed):
`nice -n 10 pnpm --filter backend exec jest --runTestsByPath src/exams/practice-tests.service.spec.ts src/principal/principal-leave-projection.helper.spec.ts --maxWorkers=3`

- Practice list was temporarily changed to return []; the leave-grant check was
  temporarily reduced to the missing-tenant check. Expected failing output:
  `Tests:       7 failed, 7 passed, 14 total`
- The practice test reported `Received promise resolved instead of rejected`.
  The revoked-grant HTTP case reported `expected 403 "Forbidden", got 200 "OK"`.
- Both guards were restored before the passing module coverage runs below.

Mutation command M2 (tenant-change guard inverted):
`nice -n 10 pnpm --filter backend exec jest --runTestsByPath src/principal/principal-approvals.service.spec.ts --maxWorkers=3 --testNamePattern='refuses a tenant change'`

- Expected failing output: `Resolved to value: {"assessments": 1, "expenses": 1, "leaveRequests": 1}`.
- The first mutation attempt lacked count fixtures and failed with TypeError;
  fixtures were completed so the second mutation demonstrated incorrect
  success rather than an unrelated mock error. No assertion was removed.
- The comparison was restored; the final full principal selector below passed.

### Exact commands and measured coverage

Before tests: `CI=true timeout 300 pnpm install --frozen-lockfile --prefer-offline`
reported `Lockfile is up to date, resolution step is skipped` and last line
`Done in 1m 45.4s`. Each module run and targeted type check was preceded by the
required memory guard and used nice -n 10; Jest used --maxWorkers=3.

For each MODULE in exams, principal, the identical base/final selector was:

`nice -n 10 pnpm --filter backend exec jest src/MODULE --maxWorkers=3 --testRegex='.*\.(spec\.ts|repo-contract\.test\.ts)$' --coverage --coverageDirectory=OUTPUT --coverageReporters=json --coverageReporters=text-summary --collectCoverageFrom='MODULE/**/*.ts' --collectCoverageFrom='!**/*.spec.ts' --collectCoverageFrom='!**/*.spec-helper.ts' --collectCoverageFrom='!**/*.d.ts' --coverageThreshold='{}'`

Base OUTPUT was `$TMPDIR/cov-school-day-base-MODULE`; final OUTPUT was
`/Users/milton/.hermes/cache/scratch/cov-school-day-final-MODULE`. No checked-in
coverage config, exclusion, floor, threshold or ratchet was changed. The empty
per-command threshold is the module-diagnostic recipe from the prompt, not a
replacement for the authoritative whole-backend gate.

Exams base:
`Statements   : 97.06% ( 894/921 )`
`Branches     : 88.86% ( 383/431 )`
`Functions    : 100% ( 169/169 )`
`Lines        : 97.25% ( 814/837 )`
`Tests:       586 passed, 586 total`
Last line: `Ran all test suites matching src/exams.`

Exams final:
`Statements   : 97.07% ( 897/924 )`
`Branches     : 88.59% ( 373/421 )`
`Functions    : 100% ( 169/169 )`
`Lines        : 97.26% ( 818/841 )`
`Test Suites: 31 passed, 31 total`
`Tests:       588 passed, 588 total`
Last line: `Ran all test suites matching src/exams.`
The initial changed exams run had `Tests:       1 failed, 587 passed, 588 total`:
the own-school result fixture still expected a save. Its assertion was updated
to the authorized refusal and an additional no-write assertion; the failed
module selector was rerun after this fix. The transport spec was rerun after
its request-fixture formatting refactor: `Tests:       2 passed, 2 total`;
last line `Ran all test suites within paths "src/exams/practice-catalogue-refusal.transport.spec.ts".`

Principal base:
`Statements   : 94.13% ( 417/443 )`
`Branches     : 78.4% ( 276/352 )`
`Functions    : 98.71% ( 77/78 )`
`Lines        : 94.84% ( 368/388 )`
`Tests:       141 passed, 141 total`
Last line: `Ran all test suites matching src/principal.`

Principal final:
`Statements   : 94.52% ( 449/475 )`
`Branches     : 80.05% ( 297/371 )`
`Functions    : 98.8% ( 83/84 )`
`Lines        : 95.23% ( 400/420 )`
`Test Suites: 21 passed, 21 total`
`Tests:       152 passed, 152 total`
Last line: `Ran all test suites matching src/principal.`

Coverage-final.json was parsed by the scratch inspection command
`node /Users/milton/.hermes/cache/scratch/school-day-coverage.cjs`. All six
changed/new production files reported `uncovered_statement_lines=[]` and
`uncovered_function_lines=[]` for their entire files, not merely changed lines.
Module statement coverage increased in both modules; no whole-backend floor
claim is made. The scratch checker is a local inspection aid, not a new gate.

### Other verification and the remaining red

- Targeted tsc (the touched files and their dependency closure, not a prohibited
  whole-project check): `NODE_OPTIONS=--max-old-space-size=16384 nice -n 10 pnpm --filter backend exec tsc --noEmit --incremental false --project /Users/milton/.hermes/cache/scratch/school-day-tsconfig.json`.
  Output after successful exit: `PASS: touched-file TypeScript dependency closure (--noEmit --incremental false)`.
- ESLint was run from the backend package on every changed TypeScript path with
  --max-warnings=0. Final output: `PASS: changed backend files eslint --max-warnings=0`.
  First run reported `13 errors and 0 warnings potentially fixable with the --fix option.`
  in the new exam HTTP test's chained inline generic request types. A named
  PracticeRequest type and one request binding fixed the cause; lint and that
  transport test passed afterward. No lint suppression was added.
- `node scripts/check-tenancy-invariants.mjs --selftest`:
  `selftest OK: 38 probe and ratchet cases hold`.
- `node scripts/check-tenancy-invariants.mjs`: FAIL, not inherited and not
  claimed passing. Exact output:
  `  triage row TENANCY-001|backend/src/principal/principal-approvals.service.ts|profiles.findUnique|where:id: triage citation does not name the query: backend/src/principal/principal-approvals.service.ts:32 does not hold profiles.findUnique`
  The imports/injection shifted an existing auth-id lookup. The owner must
  update scripts/tenancy-blindspot-triage.md and its reviewed TRIAGE_SHA256 pin
  in scripts/check-tenancy-invariants.mjs, then rerun the gate. Those paths are
  excluded by the explicit lane. No baseline or triage was edited, and no
  formatting-only source distortion was used to preserve an obsolete citation.
- `node scripts/security-inventories.mjs --check`:
  `security inventories: current`.
- `node scripts/check-backend-jest-mount-scope.mjs`:
  `PASS: 7073 backend jest specs read only inside backend/ (INV-VERIFY-097)`.
- `node --test scripts/script-tests-registered.test.mjs`:
  `ℹ tests 15`, `ℹ pass 15`, `ℹ fail 0`; last line
  `ℹ duration_ms 233.432416`.
- `git diff --check`: exit 0, no output.

### OUT-OF-LANE handoff and LESSONS

Client follow-up: apps/portal/src/components/exams/PracticeTestList.tsx:155–156
currently renders a generic error, not a specific not-available state. The
portal owner must handle EXAMS.PRACTICE_CATALOGUE.NOT_AVAILABLE explicitly,
avoid retrying a terminal scope refusal, and never present empty-success copy.
Its caller is apps/portal/src/lib/api/exams/reports.ts:270–287. Principal clients
at apps/portal/src/lib/api/principal.ts, lib/api/principal-portal/{approvals,
dashboard}.ts and hooks/useApprovals.ts must distinguish refused reads from an
empty queue and render redaction honestly. Read capability does not permit
submitting a leave decision. Existing generated operation wrappers are not
evidence of native feature screen callers; no native screen change is claimed.

LESSONS:
- Unapproved-content sibling path | refused stale result submission as well as
  list | practice-test-results.service.ts formerly saved without an admitted
  content lifecycle | no-write HTTP assertion and preserved student-scope
  checks | final exams selector and HTTP spec passed.
- Redaction-at-query boundary | selected category/dates/identity only | legacy
  dashboard selected protected reason | exact select and exact HTTP body
  assertions | final principal selector passed; missing grant mutation failed.
- Tenant-snapshot mismatch | fail closed before aggregate count reads | separate
  principal and named-reader scope resolutions can observe a tenant change |
  explicit interleaving fixture | inverted comparison resolved counts; restored
  final principal selector passed.
- Prettier generic-chain mismatch | named request type and one typed binding |
  new transport fixture's inline generic chain | package ESLint plus transport
  test | 13 formatting errors before; zero-warning lint and two tests after.
- Source-line citation drift | runtime work finished, pin repair handed off |
  reviewed tenancy triage uses fixed line citations | unchanged checker refuses
  obsolete citation | exact failure retained above; shared owner must repair.
- Long JSON line truncation | parsed local coverage JSON with a scratch Node
  inspector | file-tool output truncated long JSON lines | parser reports
  uncovered statement/function lines | initial JSONDecodeError; subsequent
  programmatic inspection reported empty uncovered arrays for all changed
  production files. No repository parser or gate was changed.

### Round 2 structured handoff

```json
{
  "verdict": "PARTIAL",
  "jobs_built": [
    {"id":"J089","scope":"Backend refusal only; client unavailable-state rendering remains outside lane","tests":["practice-tests.service.spec.ts","practice-test-results.service.spec.ts","practice-catalogue-refusal.transport.spec.ts","exams-operations-cross-school.spec.ts"]},
    {"id":"J097","scope":"Governed native-policy-bound dashboard list/count projection; default-deny grant binding","tests":["principal-approvals-list.service.spec.ts","principal-approvals.service.spec.ts","principal-approvals-scoped-counts.spec.ts","principal-leave-projection.helper.spec.ts"]}
  ],
  "rows_not_built": [
    {"id":"J086","why":"Existing registration/section identity reconciliation goes to supervisor; no mapping or duplicate writer authorized."},
    {"id":"J089","why":"Content jurisdiction/curriculum/supplier/rights remain owner-held; client specific unavailable state is outside lane."},
    {"id":"J095","why":"Existing sports-team/activity and roster/participation identity reconciliation goes to supervisor."},
    {"id":"J096","why":"Existing staffing UUID/name and department join/leave history reconciliation goes to supervisor."},
    {"id":"J107","why":"Existing subject/class/year to published cohort/effective assignment mapping goes to supervisor."}
  ],
  "catalogue_entries_needed": [],
  "module_registration_needed": [],
  "migrations": [],
  "ports": [{"name":"WORK_LEAVE_GRANTS / WorkLeaveGrantPort.scopeFor","family":"employment.leave.read","binding_needed":"Shared named-grant source in PrincipalModule; absence uses DENY_ALL_WORK_LEAVE_GRANTS"}],
  "follow_ups": [
    "Portal owner: explicit J089 not-available state and terminal-refusal retry behavior; principal refusal/redaction rendering and transport tests.",
    "Shared gate owner: update existing principal auth-id query citation in scripts/tenancy-blindspot-triage.md and its reviewed scripts/check-tenancy-invariants.mjs pin; rerun tenancy gate.",
    "Shared grant builder: bind institution-named employment.leave.read source, without granting approval power or deriving authority from roles.",
    "Supervisor: decide exact existing-row reconciliation for J086/J095/J096/J107 separately.",
    "Release owner: review existing practice and principal operations under the intended profile; no new operation, generated projection or catalogue entry is introduced here.",
    "Canonical runner owner: whole-backend verification and assembled-tree gate evidence remain required; local module tests are not release approval."
  ]
}
```
