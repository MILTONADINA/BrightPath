import { UserRole } from '../auth/roles.decorator';

/**
 * Policy values for grade correction and withdrawal (BP-GRADE-CORRECT-001,
 * BP-GRADE-WITHDRAW-001).
 *
 * Source: OWNER-ACADEMIC-001 product-safety defaults in
 * docs/product/owner-decisions/OWNER_DECISIONS_2026-10-07.md. The school's own
 * LB-07 grade-correction policy is not yet supplied. When it is, replace these
 * values here (and only here); the service reads nothing else.
 */
export const GRADE_REVISION_POLICY = {
  /**
   * Roles that may approve or reject a revision. Profile row
   * BP-GRADE-APPROVE-001 names the school administrator and principal. SCHOOL_ADMIN
   * is an alias of ADMIN and is expanded by the role-implication rules.
   */
  approverRoles: [UserRole.ADMIN, UserRole.PRINCIPAL] as readonly string[],
  /** Roles that may read revision history. Learners and guardians never do. */
  historyReaderRoles: [UserRole.ADMIN, UserRole.PRINCIPAL] as readonly string[],
  /** The requester of a revision can never approve it (separation of duties). */
  requesterMayApprove: false,
  /** Maximum length of the mandatory reason for a correction or withdrawal. */
  reasonMaxLength: 500,
  /** Maximum rows returned by the history endpoint. */
  historyPageMaxLimit: 100,
  /** Default rows returned by the history endpoint. */
  historyPageDefaultLimit: 25,
} as const;
