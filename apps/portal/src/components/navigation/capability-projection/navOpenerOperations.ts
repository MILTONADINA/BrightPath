/**
 * Feature 41 FR-010.a (ledger BM-209): screens whose opening reads their
 * NAV_OPERATION_BINDINGS id does not cover, and the ids that admit those reads.
 *
 * PROVISIONAL: `null` means no id admits them yet, so a release build offers the
 * entry to nobody. `GET /students` and `/students/stats`, and the assessment
 * policy and school-assignment reads, have no release catalogue row (they cite
 * no list-A requirement, ledger BM-242). Name their ids here once the
 * projection can answer them. Menu presentation only.
 */
export const NAV_OPENER_OPERATIONS: Readonly<Record<string, readonly string[] | null>> = Object.freeze({
  '/students': null,
  '/academic/assessment-definitions': null,
});
