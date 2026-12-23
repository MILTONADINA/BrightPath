/**
 * Feature 01 (BPA-ACADEMIC-PUBLICATION) operation vocabulary and grants.
 *
 * FR-013: every operation of this feature is reachable only through its
 * catalogue operation id. The ids below are the proposed working ids; LB-09
 * assigns the final `catalogue_operation_id` values.
 *
 * Grants are DENY-BY-DEFAULT. OWNER-GRANT-001 (which role holds which
 * capability at the first school) is undecided, so no role is granted any
 * operation here. A role label never creates authority (CLAUDE.md rule 10).
 */
export const ACADEMIC_PUBLICATION_OPERATIONS = {
  ATTENDANCE_BULK_MARK: 'academic-publication.attendance.bulk-mark',
  GRADE_DRAFT_SAVE: 'academic-publication.grade.draft.save',
  GRADE_BULK_DRAFT_PREVIEW: 'academic-publication.grade.bulk-draft.preview',
  GRADE_BULK_DRAFT_CONFIRM: 'academic-publication.grade.bulk-draft.confirm',
  GRADE_SUBMIT: 'academic-publication.grade.submit',
  GRADE_MODERATE: 'academic-publication.grade.moderate',
  GRADE_DECIDE: 'academic-publication.grade.decide',
  GRADE_PUBLISH: 'academic-publication.grade.publish',
  GRADE_CORRECT: 'academic-publication.grade.correct',
  GRADE_WITHDRAW: 'academic-publication.grade.withdraw',
  GRADE_APPEAL_FILE: 'academic-publication.grade.appeal.file',
  GRADE_APPEAL_RESOLVE: 'academic-publication.grade.appeal.resolve',
  GRADE_PUBLISHED_READ: 'academic-publication.grade.published.read',
  GRADE_HISTORY_READ: 'academic-publication.grade.history.read',
  GRADE_REVIEW_QUEUE_READ: 'academic-publication.grade.review-queue.read',
  /** INV-AUTHZ-046: the draft operation's own input choices (its roster) and read-back (its versions). */
  GRADE_DRAFT_COHORT_READ: 'academic-publication.grade.draft.cohort.read',
  /** FR-020: the publisher's approved, unpublished versions; not authorized history. */
  GRADE_AWAITING_PUBLICATION_READ:
    'academic-publication.grade.awaiting-publication.read',
  /** FR-022: the assessments of the drafter's own current assignments. */
  GRADE_DRAFT_ASSESSMENTS_READ:
    'academic-publication.grade.draft.assessments.read',
} as const;

export type AcademicPublicationOperation =
  (typeof ACADEMIC_PUBLICATION_OPERATIONS)[keyof typeof ACADEMIC_PUBLICATION_OPERATIONS];

const OPS = ACADEMIC_PUBLICATION_OPERATIONS;

/**
 * Role grants per operation. Every list is empty until OWNER-GRANT-001 is
 * decided; an empty list denies the operation for every caller.
 */
export const ACADEMIC_PUBLICATION_GRANTS: Readonly<
  Record<AcademicPublicationOperation, readonly string[]>
> = Object.freeze({
  [OPS.ATTENDANCE_BULK_MARK]: [],
  [OPS.GRADE_DRAFT_SAVE]: [],
  [OPS.GRADE_BULK_DRAFT_PREVIEW]: [],
  [OPS.GRADE_BULK_DRAFT_CONFIRM]: [],
  [OPS.GRADE_SUBMIT]: [],
  [OPS.GRADE_MODERATE]: [],
  [OPS.GRADE_DECIDE]: [],
  [OPS.GRADE_PUBLISH]: [],
  [OPS.GRADE_CORRECT]: [],
  [OPS.GRADE_WITHDRAW]: [],
  [OPS.GRADE_APPEAL_FILE]: [],
  [OPS.GRADE_APPEAL_RESOLVE]: [],
  [OPS.GRADE_PUBLISHED_READ]: [],
  [OPS.GRADE_HISTORY_READ]: [],
  [OPS.GRADE_REVIEW_QUEUE_READ]: [],
  [OPS.GRADE_DRAFT_COHORT_READ]: [],
  [OPS.GRADE_AWAITING_PUBLICATION_READ]: [],
  [OPS.GRADE_DRAFT_ASSESSMENTS_READ]: [],
});

/**
 * FR-013 / FR-015: operations FIRST_SCHOOL_PORTAL_V1 never admits. They are
 * denied at the server before any domain read, whatever the grants or the
 * school policy say (no mark-all-present, no bulk grade draft).
 */
export const ACADEMIC_PUBLICATION_PROFILE_DENIED: ReadonlySet<AcademicPublicationOperation> =
  new Set<AcademicPublicationOperation>([
    OPS.ATTENDANCE_BULK_MARK,
    OPS.GRADE_BULK_DRAFT_PREVIEW,
    OPS.GRADE_BULK_DRAFT_CONFIRM,
  ]);

/** True when one of the caller's school-scoped roles is granted the operation. */
export function isAcademicPublicationGranted(
  operation: AcademicPublicationOperation,
  roles: readonly string[],
): boolean {
  const granted = ACADEMIC_PUBLICATION_GRANTS[operation];
  return roles.some((role) => granted.includes(role));
}
