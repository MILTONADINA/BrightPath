/**
 * Feature 96 FR-023: every writer of the legacy enrolment, membership and
 * membership-end tables, each either locked (it takes the learner-year lock)
 * or exempt. `writes` counts the write statements in the file, so a new write
 * in a listed file fails the census too.
 */
export interface LearnerYearWriter {
  file: string;
  writes: number;
}
export interface ExemptWriter extends LearnerYearWriter {
  reason: string;
}

export const LOCKED_WRITERS: readonly LearnerYearWriter[] = [
  {
    file: 'enrolment-create/enrolment-create-transaction.helper.ts',
    writes: 1,
  },
  { file: 'enrollments/enrollment-capacity-guard.ts', writes: 1 },
  { file: 'enrollments/enrollment-bulk-capacity-guard.ts', writes: 1 },
  { file: 'enrollments/enrollments-mutations-transfer.helper.ts', writes: 1 },
  { file: 'enrollments/enrollments-promotions.service.ts', writes: 1 },
  { file: 'enrollments/enrollment-batch-promote.helper.ts', writes: 1 },
  { file: 'enrollments/enrollment-promotion-writer.ts', writes: 2 },
  {
    file: 'enrollments/learner-batch/learner-batch-item-commit.helper.ts',
    writes: 1,
  },
  { file: 'students/students-enroll-ops.service.ts', writes: 1 },
  { file: 'enrollments/enrollment-status-guard.ts', writes: 1 },
  { file: 'enrollments/enrollment-delete.helper.ts', writes: 1 },
  { file: 'enrollments/enrollment-batch-withdraw.helper.ts', writes: 1 },
];

const RULING =
  'Ledger BM-224. Review: merge-receipts/verifier-enrolment-race-delta-49f40e0dff.json. supervisor ruling 2026-12-23, owner confirms before main.';

export const EXEMPT_WRITERS: readonly ExemptWriter[] = [
  {
    file: 'enrolment-read/membership-exit.helper.ts',
    writes: 1,
    reason: `FR-014 exit: appends an end fact, so it can only end. ${RULING}`,
  },
  {
    file: 'enrollments/enrollment-held-year.helper.ts',
    writes: 1,
    reason: `closeUnheldEnrollments only ends rows of other years. ${RULING}`,
  },
  {
    file: 'students/student-status-transition.helper.ts',
    writes: 1,
    reason: `learner status change only ends enrolled rows. ${RULING}`,
  },
  {
    file: 'students/student-soft-delete.helper.ts',
    writes: 1,
    reason: `removal cascade only ends enrolled rows. ${RULING}`,
  },
  {
    file: 'gdpr/gdpr-erasure.service.ts',
    writes: 1,
    reason: `erasure only ends rows. ${RULING}`,
  },
  {
    file: 'queues/provisioning-cleanup.service.ts',
    writes: 1,
    reason: `cleanup deletes learners, so it only removes. ${RULING}`,
  },
  {
    file: 'students/students-create-helpers.service.ts',
    writes: 1,
    reason: `the learner row is created in the same transaction. ${RULING}`,
  },
];
