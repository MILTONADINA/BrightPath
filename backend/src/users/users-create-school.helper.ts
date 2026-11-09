import { NotFoundException } from '@nestjs/common';
import type { PrismaService } from '../prisma/prisma.service';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { resolveGrantOrganizationId } from '../auth/role-grant-scope.helper';

/**
 * INV-TENANCY-002: the school a newly created profile is filed under.
 *
 * - A school-scoped creator files it under its own school; a creator scoped to
 *   several schools names one with `organization_id`, which must be in scope.
 * - A tenant-wide creator may name a school, which must belong to the tenant;
 *   without one the profile keeps no school (existing behaviour).
 *
 * Returns undefined when no school is to be written.
 */
export async function resolveCreateProfileSchool(
  prisma: PrismaService,
  tenantId: string,
  scope: ActorOrganizationScope | undefined,
  requestedOrganizationId: string | undefined,
): Promise<string | undefined> {
  if (scope && !scope.tenantWide) {
    return (
      resolveGrantOrganizationId(scope, requestedOrganizationId) ?? undefined
    );
  }
  if (!requestedOrganizationId) return undefined;
  const school = await prisma.organizations.findFirst({
    where: { id: requestedOrganizationId, tenant_id: tenantId },
    select: { id: true },
  });
  if (!school) throw new NotFoundException('School not found');
  return school.id;
}
