import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { scopeCoversOrganization } from '../common/organization-scope.helper';
import { financeForbidden } from './finance-refusal';

type OrganizationReader = Pick<Prisma.TransactionClient, 'organizations'>;

/** Global fee definitions are readable in a school, but only tenant-wide actors may mutate them. */
export function feeStructureReadScopeWhere(
  scope?: ActorOrganizationScope,
): Prisma.fee_structuresWhereInput {
  if (!scope || scope.tenantWide) return {};
  return {
    AND: [
      {
        OR: [
          { organization_id: { in: scope.organizationIds } },
          { organization_id: null },
        ],
      },
    ],
  };
}

export function feeStructureWriteScopeWhere(
  scope?: ActorOrganizationScope,
): Prisma.fee_structuresWhereInput {
  if (!scope || scope.tenantWide) return {};
  return { organization_id: { in: scope.organizationIds } };
}

async function assertOrganizationInTenant(
  prisma: OrganizationReader,
  tenantId: string,
  organizationId: string,
): Promise<void> {
  const row = await prisma.organizations.findFirst({
    where: { id: organizationId, tenant_id: tenantId },
    select: { id: true },
  });
  if (!row) throw new NotFoundException('Organization not found');
}

function assertTargetAuthorized(
  scope: ActorOrganizationScope | undefined,
  organizationId: string | null,
): void {
  if (!scope) return; // internal/legacy callers; guarded HTTP always passes scope
  if (!scopeCoversOrganization(scope, organizationId)) {
    throw financeForbidden(
      organizationId === null
        ? 'A tenant-wide ADMIN role is required for a tenant-wide fee'
        : 'Your ADMIN role is not scoped to that organization',
    );
  }
}

export async function resolveFeeStructureCreateOrganization(
  prisma: OrganizationReader,
  tenantId: string,
  scope: ActorOrganizationScope | undefined,
  requested: string | null | undefined,
): Promise<string | null> {
  let target = requested;
  if (target === undefined) {
    if (!scope || scope.tenantWide) target = null;
    else if (scope.organizationIds.length === 1)
      target = scope.organizationIds[0];
    else
      throw new BadRequestException(
        'organization_id is required when the ADMIN role covers multiple organizations',
      );
  }
  assertTargetAuthorized(scope, target);
  if (target) await assertOrganizationInTenant(prisma, tenantId, target);
  return target;
}

export async function resolveFeeStructureUpdateOrganization(
  prisma: OrganizationReader,
  tenantId: string,
  scope: ActorOrganizationScope | undefined,
  current: string | null,
  requested: string | null | undefined,
): Promise<string | null> {
  assertTargetAuthorized(scope, current);
  const target = requested === undefined ? current : requested;
  assertTargetAuthorized(scope, target);
  if (target) await assertOrganizationInTenant(prisma, tenantId, target);
  return target;
}
