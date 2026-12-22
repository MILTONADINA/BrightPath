# School-day build disposition — 2026-12-22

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
