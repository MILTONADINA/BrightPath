import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { PrismaService } from '../prisma/prisma.service';

/**
 * Institution-model semantics (BP-INSTITUTION-MODEL-SEMANTICS-001, FR-024, and the
 * curriculum-example guard of FR-004 / BP-BLUEPRINT-0351-R03).
 *
 * A term-shaped school calendar, a class/cohort and a class membership belong to
 * the school model only. The institution level belongs to the school leaf, not
 * the tenant: feature 62 keeps "institution type, level, accreditation data" per
 * leaf (taxonomy version, projected onto `schools.level`) and ADR-006 pairs each
 * leaf organization with exactly one `schools` profile. `tenants.type` carries a
 * commercial/setup vocabulary ('k12', 'school', 'group', 'standalone') and is
 * never read as a level. The level vocabulary is that of
 * apps/portal/src/lib/constants/institution-levels.ts. Tertiary, TVET,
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

/**
 * Refuse a school-model operation unless the request's school leaf is a school
 * institution. The level is read from that leaf's own `schools` profile under
 * the tenant + leaf predicate, so a sibling school's or another tenant's level is
 * never used; a missing profile or null level fails closed.
 */
export async function assertSchoolInstitutionModel(
  prisma: PrismaService,
  tenantId: string,
  organizationId: string,
  operation: SchoolModelOperation,
): Promise<void> {
  const school = await prisma.schools.findFirst({
    where: { tenant_id: tenantId, organization_id: organizationId },
    select: { level: true },
  });
  const level = school?.level ?? null;
  if (!isSchoolInstitutionLevel(level)) {
    throw institutionModelUnavailable(operation, level);
  }
}
