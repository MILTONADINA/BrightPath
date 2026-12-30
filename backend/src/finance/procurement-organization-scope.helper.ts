import { BadRequestException, NotFoundException } from '@nestjs/common';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { scopeCoversOrganization } from '../common/organization-scope.helper';
import type { PrismaService } from '../prisma/prisma.service';
import { financeForbidden } from './finance-refusal';

export function procurementOrganizationWhere(scope?: ActorOrganizationScope) {
  if (!scope) throw financeForbidden('Organization scope is required');
  return scope.tenantWide
    ? {}
    : { organization_id: { in: scope.organizationIds } };
}

export async function resolveProcurementCreateOrganization(
  prisma: PrismaService,
  tenantId: string,
  requested: string | undefined,
  scope?: ActorOrganizationScope,
): Promise<string | null> {
  if (!scope) throw financeForbidden('Organization scope is required');
  if (requested) {
    const organization = await prisma.organizations.findFirst({
      where: { id: requested, tenant_id: tenantId },
      select: { id: true },
    });
    if (!organization) throw new NotFoundException('Organization not found');
    if (!scopeCoversOrganization(scope, requested)) {
      throw financeForbidden('That school is outside your authority');
    }
    return requested;
  }
  if (scope.tenantWide) return null;
  if (scope.organizationIds.length === 1) return scope.organizationIds[0];
  throw new BadRequestException(
    'Name the school this procurement requisition belongs to',
  );
}
