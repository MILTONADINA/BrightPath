# fixq 2: enrollments-8, assessments-11 (school pass mark), and the INV-VERIFY-013 sweep (2026-11-29)

Status: PARTIAL. enrollments-8 and assessments-11 are closed; the sweep is done for the grades and report-cards modules
only. The sweep sites listed under "Sweep: NOT done" are unfixed and each needs its own commit and test.
Predecessor record: `docs/evidence/fixq-ledger-grades-enrolment-20261129.md` (first pass).

Readings taken (standing clarifications d/e, one line each):
- enrollments-8: `academic_years` has NO school column, so the year is resolved by tenant. The school is the TARGET
  section's school (`classes.organization_id`) and is predicated on the source LEARNERS (`students.organization_id`) in
  the row query (the same school key `EnrollmentWriteScopeGuard` uses). A section with no class has no school: 404.
- enrollments-8: "reported `conflicted` on its item" is the existing per-item envelope with
  `error: "Conflicted: not an active row of the source academic year in the target school"`; no new response field.
- assessments-11: `grading_systems.passing_score` is read on the system's own `min_score`..`max_score` scale and is
  returned as a percentage; null min/max, max <= min, or a score outside the scale is "not configured" (fail closed).
  An assessment's own `passing_marks` still wins; the school pass mark is the fallback tier the first pass could not read.
- grades-3 sweep: as in the first pass, one weighted computation is one subject (term + subject for the transcript);
  a refusal in one subject refuses the whole transcript / report card.

## enrollments-8: CLOSED (commit d471f216de)

Model lines, `backend/prisma/schema.prisma` (academic_years):
`start_date                   DateTime                       @db.Date` and `tenant_id                    String                         @db.Uuid`;
there is no `school_id`/`organization_id` column on the model. `@db.Date` is a calendar date with no time or zone, so
"predecessor" is a strict comparison of UTC-midnight instants (no timezone shift can reorder two years).
- Verified still true on this tree: `enrollment-batch-promote.helper.ts` read `{ deleted_at: null, id: { in }, tenant_id }`.
- Clause: INV-TRUTH-040 (a write path must not fabricate an official record from an undeclared period) and INV-TENANCY-013
  (the read carries tenant, school and resource). INV-TRUTH-004 is about capped responses and does not fit.
- Test first: `backend/src/enrollments/enrollment-promotion-source-year.INV-TRUTH-040.spec.ts`: 6 of 7 failed before the fix.
- Fix: `BatchPromoteDto.sourceAcademicYearId` (optional UUID, Swagger documented). New
  `enrollment-promotion-source.helper.ts`: explicit id is checked with tenant (another tenant's id: 404 "Source academic year
  not found"); otherwise the unique strict predecessor by `start_date`, else 400
  `{code: ENROLLMENT.PROMOTION.SOURCE_YEAR_REQUIRED, reason: NO_PREDECESSOR | AMBIGUOUS_PREDECESSOR}` before anything is
  read or written. Source rows are read with tenant + source year + school; ids outside them that still exist in the
  tenant are `Conflicted`, never promoted; unknown ids keep "Not found".
- Sweep of the module for the same shape: `promote()` (single section, by `from_class_section_id`) names its source section
  and is not a year-less batch, so it is unchanged. Existing specs that called `batchPromote` without a source year were
  given a source year or the school double (`enrollments.service.spec.ts` 14 calls, `enrollment-promote-year-natural-key`,
  `enrollment-promotion-claim`, `enrollment-official-record-audit`, `enrollments.controller.spec.ts` +1 test).
- Wire changes (openapi/Dart NOT regenerated): `BatchPromoteDto` gains optional `sourceAcademicYearId`;
  `POST /enrollments/batch-promote` can answer 400 with the code above and 404 for an unknown source year. An existing
  client that sends no source year gets the derived year, or the 400 when it cannot be derived.
  Portal `PromoteStudentsDialog` does not send the field yet (optional): not changed here.
- Mutation proof: predicates removed from the source read: `Tests:       3 failed, 4 passed, 7 total`; restored:
  `Tests:       7 passed, 7 total`.

## assessments-11 part 2: CLOSED (commit f4c1a62bba)

Model lines (`grading_systems`): `is_active     Boolean?  @default(true)`, `is_default    Boolean?  @default(false)`,
`min_score     Decimal?  @db.Decimal(5, 2)`, `max_score     Decimal?  @db.Decimal(5, 2)`,
`passing_score Decimal?  @db.Decimal(5, 2)`, and `organization_id String?        @db.Uuid`. The model DOES carry a school
column (nullable = tenant-wide), so the school is predicated: with a school given only a tenant-wide system or that
school's own system is eligible.
- Clause: INV-TRUTH-021 / INV-TRUTH-040. Test first: `assessments/school-pass-mark.INV-TRUTH-021.spec.ts`: 16 of 17 failed.
- Fix: ONE resolver `resolveSchoolPassMark` (tenant + `is_default` + `is_active` + school; exactly one row, `take: 2`) and
  `resolveAssessmentPassThreshold` (own `passing_marks`, else the school percent of the assessment maximum) in
  `assessments/assessment-pass-threshold.helper.ts`, used at the three sites of the first pass. Never 50 percent.
- The pinned spec `assessment-pass-threshold.INV-TRUTH-021.spec.ts` was edited ONLY to add an empty `grading_systems`
  double (no assertion removed); its ledger hash is re-pinned in the record commit.
- Wire change: none new (same fields as the first pass); more assessments now report a pass rate (those with a school pass mark).
- Mutation proof: `is_default` predicate removed: `Tests:       2 failed, 15 passed, 17 total`; restored:
  `Tests:       17 passed, 17 total`.

## Sweep (INV-VERIFY-013): classification of every hit

Pass-mark sites (a private 50 percent used as a pass/fail claim):
- FIXED grades: `grades-academic-performance.helper.ts` (`PASS_MARK`), commit 1998559540.
- NOT done (unfixed): `grades/grades-student-stats-read.helper.ts:11` (`percentage: { gte: 50 }`),
  `grades/grades-teacher-performance.service.ts:16` (`PASS_PERCENTAGE`), `teacher/teacher-widgets.service.ts:11`
  (`PASS_MARK`, trend), `teacher/teacher-parent-analytics.helper.ts:5` (`PASS_PERCENTAGE`),
  `exams/exams-report-stats.util.ts:86` (`avg_pct >= 50`), `departments/departments-stats.helper.ts:87` (`gte: 50`),
  `analytics/analytics-dashboard-stats.helper.ts:158`, `analytics/insights-tenant-data.helper.ts:63` (`lt: 50`),
  `analytics/stats-class.service.ts:89`, `analytics/class-performance-report-dataset.helper.ts:181` (`maximum * 0.5`),
  `analytics/advanced-analytics-overview.helper.ts:133`, `analytics/stats-dashboard.service.ts:67`.
  Each needs `resolveSchoolPassMark` (percent bound into the filter, null statistic and "not configured" wording when
  absent), a nullable wire field and a portal reader check. They were found by the three greps of the task plus
  `(gte|gt|lt): 50` and `PASS_*` constants; the task's own regex misses the Prisma `gte: 50` and constant shapes.
Weight sites (`?? 1` / `COALESCE(weight, 1)` next to real weights):
- FIXED grades transcript SQL (`grades-transcript.service.ts`) and report cards (`report-cards.helpers.ts`, commit 15947df34a):
  shared `assertWeightsComplete` in `grades/grades-average.helper.ts` (all null: equal; some null: 422
  `GRADE.ASSESSMENT.WEIGHTS_INCOMPLETE` naming the assessments). `grades-average.helper.ts` `weightFor` now calls it too.
- NOT done: `exams/exams-report-stats.util.ts:66` `COALESCE(a.weight, 1)`.
Not pass marks or weights (left alone, with the reason):
- `grades/grades-scale.helper.ts:121` and `academic/report-cards/report-cards-pdf.service.ts:35`: the legacy default letter
  band `>= 50 -> 'E'` of a grade scale, not a pass/fail claim.
- `analytics/engagement-risk.util.ts:78,103`, `analytics/analytics-risk.util.ts:78`: risk-level heuristics on a risk score.
- `assessments/lms-quiz-question-schema.helper.ts:160`, `messages/messages-send-suppression.helper.ts:59`,
  `common/ux/ux-evidence-gate.helper.ts:198`, `common/ux/ux-theme-contract.helper.ts:108`,
  `finance/bulk-invoice-generation.helper.ts:162`: counts and lengths.
- every `page ?? 1`, `version ?? 1`, `quantity ?? 1`, `attempt_no ?? 1` hit: paging, versions and counters.

Value changes for existing data (the defect being fixed):
- Subject pass count: subject averages `[55, 65]` with a school pass mark of 60: before `passedSubjects: 2`, after `1`;
  with no school pass mark: before `2`, after `null` and `passMarkConfigured: false`.
- Transcript / report card, subject with weights `70` and `null` for percentages `50` and `100`: before
  `(50*70 + 100*1) / 71 = 51.41`, after a 422 naming the unweighted assessment. All-null subjects are unchanged (75).
- Wire changes (openapi/Dart NOT regenerated): `passedSubjects` becomes `number | null` and `passMarkConfigured` is added on the
  per-term academic performance read (portal type widened in `apps/portal/src/lib/api/grades/academic.ts`; no portal screen
  reads `passedSubjects`); `GET .../transcript` and the report-card endpoints can answer 422 where they answered 200.

Specs changed to keep their assertions: `grades.service.spec.ts` (the transcript SQL fake now understands `FILTER` and
`JSONB_AGG`), `grades-academic-standing.service.spec.ts` (school pass mark double; the `toEqual` gains
`passMarkConfigured: true`), `grades-current-student-visibility.spec.ts`, `fr-001.legacy-rank-absence.spec.ts`.
