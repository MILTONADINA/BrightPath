/**
 * Feature 41 FR-009e (PROVISIONAL, ledger BM-126): approver families whose
 * approve route is catalogued under a PENDING REGISTRATION id: that id, and the
 * catalogue operation that approves. The portal's generated id list reads this
 * table, so every value stays a string literal.
 */
export const APPROVER_DUTY_FAMILIES = {
  // Reason: no release selector reads a disabled marker, so a list A id would enable the rows.
  // Ledger BM-147, BM-126. Review file: merge-receipts/verifier-section-link-pending-id-b3695919f9.json
  // supervisor ruling 2026-12-23, owner confirms before main
  cohort_section_link: {
    id: 'BP-ENROLMENT-SECTION-LINK-001',
    operation: 'enrolment.cohort_section_link.publish',
  },
} as const;
