import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import { recordDigest } from '../record-boundary-common.helper';

/**
 * BP-REPORT-CARD-ISSUE-001 / BP-REPORT-CARD-REISSUE-001 (FR-030..FR-032).
 *
 * O-31-3: report cards are not in the first school's observation window. That
 * is held by the release fence (the routes' catalogue rows are on no release
 * list), not by a constant here; who may act is the stored school grant.
 */

/** Report-card source migration this module fails closed against. */
export const REPORT_CARD_ISSUES_MIGRATION =
  '20261110124521_31_record_boundary_records.sql';

/** Upper bound of published grade rows one learner-term report card binds. */
export const REPORT_CARD_SOURCE_MAX = 500;

/**
 * The one server-side template. The renderer is server-owned: a client never
 * supplies a document, a PDF or a field value (FR-031). Rank, position, GPA,
 * points and class-average fields are not approved (FR-031, FR-032).
 */
const APPROVED_FIELDS = [
  'subject',
  'assessment',
  'marks_obtained',
  'max_marks',
  'percentage',
  'letter_grade',
  'remarks',
] as const;

const REQUIRED_FIELDS = [
  'subject',
  'assessment',
  'marks_obtained',
  'max_marks',
] as const;

export const REPORT_CARD_TEMPLATE = Object.freeze({
  id: 'report-card-standard-v1',
  version: 1,
  approved_fields: APPROVED_FIELDS,
  required_fields: REQUIRED_FIELDS,
});

export type ReportCardField =
  (typeof REPORT_CARD_TEMPLATE.approved_fields)[number];

/** Locales the server template renders. A locale is a candidate, not a default. */
export const REPORT_CARD_LOCALES = ['en'] as const;

/** Content address of the template definition the document is bound to. */
export const REPORT_CARD_TEMPLATE_HASH = recordDigest(REPORT_CARD_TEMPLATE);

const UNAPPROVED_FIELD = /(rank|gpa|position|points|class_average|percentile)/;

/**
 * The fields the document renders: the required set plus any approved optional
 * field. Any rank/GPA-shaped or unknown field fails the issue (typed 422).
 */
export function resolveReportCardFields(
  requested?: string[],
): ReportCardField[] {
  const approved: readonly string[] = REPORT_CARD_TEMPLATE.approved_fields;
  for (const field of requested ?? []) {
    if (UNAPPROVED_FIELD.test(field) || !approved.includes(field)) {
      throw new DomainException(
        ErrorCode.REPORT_CARD_ISSUE_FIELD_NOT_APPROVED,
        'A requested report-card field is not approved',
        { field },
      );
    }
  }
  const wanted = new Set<string>([
    ...REPORT_CARD_TEMPLATE.required_fields,
    ...(requested ?? []),
  ]);
  return REPORT_CARD_TEMPLATE.approved_fields.filter((field) =>
    wanted.has(field),
  );
}
