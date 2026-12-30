# fixq: assessments-11, grades-3, enrollments-8 (2026-11-29)

Source: `docs/evidence/ledger-adjudicate-hypotheses-20261129.md` rows assessments-11, enrollments-8 and grades-3;
ledger read by gate [66]: `scripts/masterpiece/state.json` (checked by `scripts/masterpiece/ledger_integrity.py`).
CTO decisions of 2026-11-29 02:55 CST were applied as written.

Readings taken (standing clarification d):
- grades-3: "the computation" is one `calculateWeightedAverage` call, i.e. one subject's weighted average; a refusal in any
  subject refuses the whole report card.
- assessments-11: the empty-cohort answer of the assessment-detail aggregate keeps its legacy zeros (it makes no pass claim
  and the extra lookup would change the query shape other specs pin).

## assessments-11: CLOSED (commit f319b49c69)

- Verified still true on this tree: three sites counted `>= 0.5 * max`: `assessment-read.helper.ts` (SQL),
  `grades/assessment-stats.util.ts` (detail aggregate, `passMark = max * 0.5`), `grades/grades-reads.service.ts:169`.
- Clause: INV-TRUTH-021 (a fabricated fallback must not be returned as a plausible measurement).
- Test first: `backend/src/assessments/assessment-pass-threshold.INV-TRUTH-021.spec.ts`: 7 of 8 failed before the fix.
- Fix: new `assessments/assessment-pass-threshold.helper.ts` (`resolvePassThreshold`); the SQL reads the assessment's own
  `passing_marks` (tenant and assessment predicated); null => `passed/failed/passRate/failRate/passThreshold = null`,
  `passThresholdConfigured = false`.
- Sweep (same module shape): the three sites above. NOT touched, other modules, same 50% shape:
  `grades/grades-academic-performance.helper.ts` (PASS_MARK 50 on subject averages), `teacher/teacher-widgets.service.ts`,
  `exams`, `departments`. They need their own rows.
- OPEN, no source on this tree: the school grading-policy pass mark. `institution_policy_versions.grading_policy` holds
  only `grading_scheme_ref`, `grading_scale_versions.spec` has no pass field, `grading_systems.passing_score` has no reader
  or writer. So the fallback tier of the decision cannot be read; where `passing_marks` is null the answer is "not configured".
  Question for the CTO: (1) read `grading_systems.passing_score` of the active default system, scaled by its
  `min_score`/`max_score` (small; unit is undocumented); (2) add a pass mark to the published grading policy
  (new publish contract, migration and DTO); (3) keep "not configured" until the policy exists (current behaviour, zero cost).
- Wire changes (openapi/Dart NOT regenerated): `AssessmentStatisticsResponseDto` (`GET /assessments/:id/statistics`) and the
  `statistics` object of `GET /grades/assessments/:id/detail` and `getGradeStatistics`: `passed`, `failed`, `passRate`,
  `failRate` become nullable; new `passThreshold: number|null`, `passThresholdConfigured: boolean`.
  Portal: `AssessmentDetail.tsx` renders "Pass threshold not configured" for a null rate
  (`AssessmentDetail.test.tsx`, 3 passed).

## grades-3: CLOSED (commit 278df40bc1)

- Verified still true: `grades-reports.service.ts:131` `?? 1`, plus `grades-average.helper.ts` (`weights.get(..) ?? 1`) and
  `grades-student-average.helper.ts:64` (`row.weight ?? 1`).
- Clause: INV-TRUTH-040 (no fabricated value for an unknown fact in an official record); INV-TRUTH-034 is the sibling.
- Test first: `backend/src/grades/grades-null-weight.INV-TRUTH-040.spec.ts`: 4 of 8 failed before the fix (the 4 controls passed).
- Fix: all-null weighs equally; some-null refuses with 422 `GRADE.ASSESSMENT.WEIGHTS_INCOMPLETE` and
  `assessments_without_weight: [{assessment_id, name}]` (`AssessmentWeightsIncompleteException`, same raw-code pattern as the
  grading-scale 422s; no ErrorCode registered). `grades-reports.service.ts` accumulator type moved to
  `grades-reports-subject-result.types.ts` to stay under the 200-line cap.
- Wire change: `GET .../report-card` and the student-average endpoint can now answer 422 where they answered 200.
- Sweep NOT touched (other module): `academic/report-cards/report-cards.helpers.ts:102` `result.assessments?.weight ?? 1`.

## enrollments-8: STOPPED, needs a product answer

The decision requires reading source rows "only from its declared source period". The batch-promote request declares none:
`BatchPromoteDto` carries `enrollmentIds`, `toClassSectionId`, `toGradeLevelId` and `academicYearId`, and `academicYearId`
is the TARGET year (it feeds `assertPromotionTargetInTenant` and `partitionAlreadyActiveInYear`). No source year exists on the
wire or in a document, so a year predicate cannot be written without inventing one. Nothing was changed for this row and its
ledger entry stays HYPOTHESIS. Candidates:
1. Add optional `sourceAcademicYearId` to `BatchPromoteDto`; out-of-year and out-of-school rows reported conflicted.
   Cost: additive request field, openapi/Dart regeneration, `PromoteStudentsDialog` must send it; when omitted the
   behaviour is undefined (conflict everything, or the legacy read).
2. Derive the source as the target year's predecessor by `start_date` in the target school. Cost: no wire change, but a wrong
   answer for skipped or overlapping calendars, and an ordering read that must be complete (INV-TRUTH-004).
3. Require one academic year per batch (all rows must share it) with no declared year. Cost: smallest, but it does not stop a
   whole batch of stale-year rows from being promoted.

## Checks

Run results are quoted in the final report of the job; the pinned ledger hashes are verified by
`python3 scripts/masterpiece/ledger_integrity.py --state scripts/masterpiece/state.json --root .`.
