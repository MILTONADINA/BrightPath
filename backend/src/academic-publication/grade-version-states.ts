/**
 * Grade version states (feature 01 Key Entities: GradeDraft / GradeVersion).
 * Every transition APPENDS a new immutable `grade_versions` row; no state is
 * ever reached by updating a row in place.
 */
export const GRADE_VERSION_STATES = {
  DRAFT: 'DRAFT',
  SUBMITTED: 'SUBMITTED',
  RETURNED: 'RETURNED',
  MODERATED: 'MODERATED',
  APPROVED: 'APPROVED',
  REJECTED: 'REJECTED',
  PUBLISHED: 'PUBLISHED',
  WITHDRAWN: 'WITHDRAWN',
} as const;

export type GradeVersionState =
  (typeof GRADE_VERSION_STATES)[keyof typeof GRADE_VERSION_STATES];

/** States in which the author may still append another draft. */
export const DRAFTABLE_STATES: readonly GradeVersionState[] = [
  GRADE_VERSION_STATES.DRAFT,
  GRADE_VERSION_STATES.RETURNED,
  GRADE_VERSION_STATES.REJECTED,
];

/** How a version was authored (provenance). */
export const GRADE_VERSION_SOURCES = {
  PORTAL: 'PORTAL',
  BULK_DRAFT: 'BULK_DRAFT',
  CORRECTION: 'CORRECTION',
  APPEAL_CORRECTION: 'APPEAL_CORRECTION',
  REVIEW: 'REVIEW',
} as const;

export type GradeVersionSource =
  (typeof GRADE_VERSION_SOURCES)[keyof typeof GRADE_VERSION_SOURCES];

/** The only audience of FIRST_SCHOOL_PORTAL_V1 (FR-009, FR-014, O-01-2). */
export const GRADE_PUBLICATION_AUDIENCES = ['AUTHORIZED_STAFF'] as const;
export type GradePublicationAudience =
  (typeof GRADE_PUBLICATION_AUDIENCES)[number];

export const GRADE_REVIEW_KINDS = {
  MODERATION: 'MODERATION',
  APPROVAL: 'APPROVAL',
} as const;

export const GRADE_APPEAL_STATUSES = {
  FILED: 'FILED',
  CONFIRMED: 'CONFIRMED',
  REMANDED: 'REMANDED',
  CORRECTED: 'CORRECTED',
} as const;
