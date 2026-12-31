/**
 * Feature 96 FR-016.a: a section derived from a cohort takes learners through
 * memberships only; no stored legacy enrolment is written into it.
 */
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';

/** `sourceCohortKey` is null or absent on a typed section. */
export function refuseDerivedSection(
  sourceCohortKey: string | null | undefined,
): void {
  if (!sourceCohortKey) return;
  throw new DomainException(
    ErrorCode.CLASS_SECTION_FROM_COHORT_NO_LEGACY_ENROLMENT,
    'This section comes from a cohort. Learners join it by enrolling in the cohort.',
  );
}
