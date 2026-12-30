/**
 * A category (or part of one) the access export withholds, stated in the
 * export itself so the subject is told, never silently given less.
 *
 * The clinical-history restriction receipt (counts of restricted copies) lives
 * in `gdpr-export-restriction.helper.ts`; this file holds the withheld-category
 * notice. The export carries both: `restricted` and `restrictions`.
 */
export interface GdprExportRestriction {
  /** The export key the restriction applies to. */
  category: string;
  /** Which rows of the category are withheld. */
  withheld: string;
  /** Stable machine reason. */
  reason_code: string;
  /** The rule that withholds them. */
  basis: string;
  /** The open review that may change it. */
  review: string;
}

/**
 * Grades not published to a learner/guardian audience through
 * academic-publication (FR-014, FR-009) are withheld; no count is given, so
 * the receipt is the same whether or not such a grade exists.
 */
export const UNPUBLISHED_GRADES_RESTRICTION: GdprExportRestriction =
  Object.freeze({
    category: 'grades',
    withheld: 'grades not published to the learner or guardian',
    reason_code: 'GRADE_NOT_PUBLISHED',
    basis:
      'feature 01 FR-014 / FR-009: no learner or guardian sees an unpublished grade',
    review:
      'LB-08 counsel: whether and for how long unpublished marks may be withheld',
  });
