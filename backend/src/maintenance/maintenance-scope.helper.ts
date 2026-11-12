import {
  ForbiddenException,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import {
  type ActorOrganizationScope,
  resolveActorCapabilityOrganizationScope,
  scopeCoversOrganization,
} from '../common/organization-scope.helper';
import { PrismaService } from '../prisma/prisma.service';

/** Roles that manage work orders (read, update, complete) and may report one. */
export const MAINTENANCE_MANAGE_ROLES = [
  'admin',
  'school_admin',
  'principal',
  'maintenance_officer',
] as const;
export const MAINTENANCE_REPORT_ROLES = [
  ...MAINTENANCE_MANAGE_ROLES,
  'cleaner',
] as const;

export interface MaintenanceActorContext {
  tenantId: string;
  scope: ActorOrganizationScope;
}

/**
 * FR-014 (BP-BLUEPRINT-0752-001): the caller's tenant and the schools the
 * capability applies to. Returns null when the caller has no tenant yet, so the
 * reads keep answering honest empty results. Prisma is service_role, so this
 * scope is the only isolation between schools of one tenant.
 */
export async function resolveMaintenanceActor(
  prisma: PrismaService,
  userId: string,
  roles: readonly string[],
): Promise<MaintenanceActorContext | null> {
  const profile = await prisma.profiles.findUnique({
    where: { id: userId },
    select: { tenant_id: true },
  });
  if (!profile?.tenant_id) return null;
  return {
    tenantId: profile.tenant_id,
    scope: await resolveActorCapabilityOrganizationScope(
      prisma,
      profile.tenant_id,
      userId,
      roles,
    ),
  };
}

/**
 * Tenant plus school predicate for every work-order query. A work order with no
 * school (legacy, not derivable) is visible to a tenant-wide grant only; a
 * school-scoped actor with no school sees nothing.
 */
export function maintenanceScopeWhere(
  ctx: MaintenanceActorContext,
): Prisma.maintenance_requestsWhereInput {
  if (ctx.scope.tenantWide) return { tenant_id: ctx.tenantId };
  return {
    tenant_id: ctx.tenantId,
    organization_id: { in: ctx.scope.organizationIds },
  };
}

function schoolRequired(): UnprocessableEntityException {
  return new UnprocessableEntityException({
    code: 'MAINTENANCE.REQUEST.SCHOOL_REQUIRED',
    message:
      'Choose the school this work order belongs to (organization_id); it cannot be inferred.',
  });
}

/**
 * The school a new work order is filed under: a requested school must be in the
 * tenant and in the caller's scope; with none requested it is used only when
 * unambiguous (the caller holds exactly one school, or the tenant has exactly
 * one leaf school).
 */
export async function resolveMaintenanceOrganizationId(
  prisma: PrismaService,
  ctx: MaintenanceActorContext,
  requested?: string,
): Promise<string> {
  if (requested) {
    const org = await prisma.organizations.findFirst({
      where: { id: requested, tenant_id: ctx.tenantId },
      select: { id: true },
    });
    if (!org) throw new NotFoundException('School not found');
    if (!scopeCoversOrganization(ctx.scope, requested)) {
      throw new ForbiddenException('You do not manage work orders there');
    }
    return requested;
  }
  if (!ctx.scope.tenantWide) {
    if (ctx.scope.organizationIds.length === 1)
      return ctx.scope.organizationIds[0];
    throw schoolRequired();
  }
  const orgs = await prisma.organizations.findMany({
    where: { tenant_id: ctx.tenantId, NOT: { is_active: false } },
    select: { id: true, parent_organization_id: true },
    take: 101,
  });
  const parents = new Set(orgs.map((o) => o.parent_organization_id));
  const leaves = orgs.filter((o) => !parents.has(o.id));
  if (leaves.length !== 1) throw schoolRequired();
  return leaves[0].id;
}
