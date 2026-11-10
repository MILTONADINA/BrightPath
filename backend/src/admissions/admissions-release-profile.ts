import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';

/**
 * Closed catalogue of admissions operations (features/feature-04-admissions.md).
 * Each id is the requirement row that owns the operation. The list is closed:
 * an id not listed here is not an admissions operation and is denied.
 */
export const ADMISSIONS_ROW_IDS = [
  'BP-APPLICATION-EVIDENCE-REQUEST-001',
  'BP-APPLICATION-REVIEW-001',
  'BP-ADMISSION-DECIDE-001',
  'BP-ADMISSION-CAPACITY-RESERVE-001',
  'BP-ADMISSION-OFFER-ISSUE-001',
  'BP-OFFER-RESPOND-001',
  'BP-APPLICATION-CORRECT-001',
  'BP-APPLICATION-WITHDRAW-001',
  'BP-APPLICATION-EXPIRE-001',
  'BP-APPLICATION-APPEAL-001',
  'BP-LEAD-CAPTURE-001',
  'BP-LEAD-CONVERSION-IDENTITY-001',
  'BP-LEAD-FOLLOWUP-001',
  'BP-PRODUCT-ANALYTICS-001',
] as const;

export type AdmissionsRowId = (typeof ADMISSIONS_ROW_IDS)[number];

export const FIRST_SCHOOL_PORTAL_V1 = 'FIRST_SCHOOL_PORTAL_V1';

/**
 * Operations the active release profile admits. FIRST_SCHOOL_PORTAL_V1 admits
 * none of the admissions rows (feature-04 Assumptions). Profile entry is the
 * only kill switch; there is no environment variable or code default that adds
 * to this set, so development and test runtimes deny exactly like production.
 */
const PROFILE_ADMITTED_ROWS: Readonly<Record<string, ReadonlySet<string>>> = {
  [FIRST_SCHOOL_PORTAL_V1]: new Set<string>(),
};

export function isAdmissionsRowAdmitted(
  row: string,
  profile: string = FIRST_SCHOOL_PORTAL_V1,
): boolean {
  if (!(ADMISSIONS_ROW_IDS as readonly string[]).includes(row)) return false;
  return PROFILE_ADMITTED_ROWS[profile]?.has(row) ?? false;
}

/**
 * Single registered disabled-operation response (feature-04 cross-spec
 * conventions: RELEASE.OPERATION.DISABLED, 404). The details carry only the
 * catalogue row id, never request, applicant or contact data.
 */
export function admissionsOperationDisabledError(
  row: string | undefined,
): DomainException {
  return new DomainException(
    ErrorCode.RELEASE_OPERATION_DISABLED,
    'This operation is not enabled in the active release profile.',
    { operation: row ?? null },
  );
}
