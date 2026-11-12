import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { PrismaService } from '../prisma/prisma.service';

/**
 * Institution-model semantics (BP-INSTITUTION-MODEL-SEMANTICS-001, FR-024, and the
 * curriculum-example guard of FR-004 / BP-BLUEPRINT-0351-R03).
 *
 * A term-shaped school calendar, a class/cohort and a class membership belong to
 * the school model only. The institution level is `tenants.type` (the vocabulary
 * of apps/portal/src/lib/constants/institution-levels.ts). Tertiary, TVET,
 * university and postgraduate institutions keep their own programme/module/credit
 * and competency semantics, which have no accepted schema in this feature yet, so a
 * school-model operation for them yields an explicit UNAVAILABLE outcome instead of
 * being coerced. An unknown or missing level fails closed the same way.
 */
export const SCHOOL_INSTITUTION_LEVELS = [
  'pre-primary',
  'primary',
  'junior-secondary',
  'secondary',
] as const;

/** Operations that only the school institution model defines. */
export type SchoolModelOperation =
  | 'ACADEMIC_CALENDAR_DRAFT'
  | 'ACADEMIC_COHORT_PUBLISH'
  | 'ACADEMIC_COHORT_SUPERSEDE'
  | 'CLASS_MEMBERSHIP_CREATE';

export function isSchoolInstitutionLevel(level: string | null): boolean {
  return (
    level !== null &&
    (SCHOOL_INSTITUTION_LEVELS as readonly string[]).includes(level)
  );
}

/** The explicit outcome for a school-model operation on a non-school institution. */
export function institutionModelUnavailable(
  operation: SchoolModelOperation,
  institutionLevel: string | null,
): DomainException {
  return new DomainException(
    ErrorCode.ACADEMIC_INSTITUTION_MODEL_UNAVAILABLE,
    'This operation belongs to the school model and is unavailable for this institution type until its own model is accepted.',
    {
      outcome: 'UNAVAILABLE',
      operation,
      institution_level: institutionLevel,
    },
  );
}

/** Refuse a school-model operation unless the tenant is a school institution. */
export async function assertSchoolInstitutionModel(
  prisma: PrismaService,
  tenantId: string,
  operation: SchoolModelOperation,
): Promise<void> {
  const tenant = await prisma.tenants.findUnique({
    where: { id: tenantId },
    select: { type: true },
  });
  const level = tenant?.type ?? null;
  if (!isSchoolInstitutionLevel(level)) {
    throw institutionModelUnavailable(operation, level);
  }
}
