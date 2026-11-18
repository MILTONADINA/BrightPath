import { ForbiddenException, NotFoundException } from '@nestjs/common';
import {
  type ActorOrganizationScope,
  scopeCoversOrganization,
} from '../common/organization-scope.helper';
import { PrismaService } from '../prisma/prisma.service';

/**
 * FR-014: the named school must exist in the caller's tenant and lie inside the
 * schools the caller's capability covers. Outside the tenant it is a 404; inside
 * the tenant but outside the caller's scope it is a 403.
 */
export async function assertPolicySchool(
  prisma: PrismaService,
  tenantId: string,
  scope: ActorOrganizationScope,
  organizationId: string,
): Promise<void> {
  const org = await prisma.organizations.findFirst({
    where: { id: organizationId, tenant_id: tenantId },
    select: { id: true },
  });
  if (!org) throw new NotFoundException('School not found');
  if (!scopeCoversOrganization(scope, organizationId)) {
    throw new ForbiddenException('You do not manage policy for that school');
  }
}

/** Mixes the caller's scope into a list filter for an optional school. */
export function policyListSchoolFilter(
  scope: ActorOrganizationScope,
  requested?: string,
): { organization_id?: string | { in: string[] } } {
  if (requested) return { organization_id: requested };
  return scope.tenantWide
    ? {}
    : { organization_id: { in: scope.organizationIds } };
}
