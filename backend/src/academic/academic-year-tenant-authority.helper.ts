import { ForbiddenException } from '@nestjs/common';
import type { PrismaService } from '../prisma/prisma.service';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { ErrorCode } from '../common/errors/error-codes';

/** Bound on the leaf-school read; a tenant past it is refused, never truncated. */
export const ACADEMIC_YEAR_TENANT_SCHOOL_LIMIT = 500;

export const ACADEMIC_YEAR_SHARED_REFUSAL =
  'An academic year is shared by every school of the tenant; creating one needs the calendar capability at each of them.';

/**
 * academic_years carries tenant_id only, so a year (and `is_current`, which is
 * unique per tenant) is shared by every leaf school of the tenant (ADR-006).
 * A school-scoped capability may therefore create one only when the caller's
 * granted schools cover every active, unarchived leaf school of the tenant.
 * The first school of a tenant passes; one administrator of a multi-school
 * group does not, so a single school never writes its siblings' years. The
 * read carries the tenant predicate (service_role bypasses RLS) and is
 * bounded: a tenant past the bound is refused rather than checked partially.
 */
export async function assertCoversEveryTenantSchool(
  prisma: Pick<PrismaService, 'organizations'>,
  tenantId: string,
  scope: ActorOrganizationScope | undefined,
  refusal: string = ACADEMIC_YEAR_SHARED_REFUSAL,
): Promise<void> {
  const granted = new Set(scope?.organizationIds ?? []);
  const schools = await prisma.organizations.findMany({
    where: {
      tenant_id: tenantId,
      type: 'school',
      archived_at: null,
      // NULL is_active counts as active (assertLeafSchool refuses only false);
      // `not: false` would drop NULL rows and let a sibling escape the check.
      OR: [{ is_active: true }, { is_active: null }],
    },
    select: { id: true },
    orderBy: { id: 'asc' },
    take: ACADEMIC_YEAR_TENANT_SCHOOL_LIMIT + 1,
  });
  if (
    schools.length === 0 ||
    schools.length > ACADEMIC_YEAR_TENANT_SCHOOL_LIMIT ||
    schools.some((s) => !granted.has(s.id))
  ) {
    throw new ForbiddenException({
      statusCode: 403,
      error: 'Forbidden',
      code: ErrorCode.OPERATION_NOT_PERMITTED,
      message: refusal,
    });
  }
}
