import {
  BadRequestException,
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

/** Roles that may read, and may change, inventory items (matches the routes). */
export const INVENTORY_READ_ROLES = ['admin', 'teacher'] as const;
export const INVENTORY_WRITE_ROLES = ['admin'] as const;

export interface InventoryActorContext {
  tenantId: string;
  scope: ActorOrganizationScope;
}

/**
 * FR-014 (BP-BLUEPRINT-0755-001): resolves the caller's tenant and the schools
 * the capability applies to. Prisma is service_role, so this scope is the only
 * isolation between schools of one tenant.
 */
export async function resolveInventoryActor(
  prisma: PrismaService,
  userId: string,
  roles: readonly string[],
): Promise<InventoryActorContext> {
  const profile = await prisma.profiles.findUnique({
    where: { id: userId },
    select: { tenant_id: true },
  });
  if (!profile?.tenant_id)
    throw new BadRequestException('User tenant not found');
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
 * The tenant plus school predicate for every inventory query. A tenant-wide
 * grant sees every school; a school-scoped actor sees only its own schools; an
 * actor with no school sees nothing (the empty `in` list matches no row).
 */
export function inventoryScopeWhere(
  ctx: InventoryActorContext,
): Prisma.inventory_itemsWhereInput {
  if (ctx.scope.tenantWide) return { tenant_id: ctx.tenantId };
  return {
    tenant_id: ctx.tenantId,
    organization_id: { in: ctx.scope.organizationIds },
  };
}

function schoolRequired(): UnprocessableEntityException {
  return new UnprocessableEntityException({
    code: 'ASSET.INVENTORY.SCHOOL_REQUIRED',
    message:
      'Choose the school this stock item belongs to (organization_id); it cannot be inferred.',
  });
}

/**
 * The school a new inventory item is filed under. A requested school must be in
 * the tenant and inside the caller's scope. With none requested, the school is
 * used only when unambiguous (the caller holds exactly one school, or the
 * tenant has exactly one leaf school); otherwise the create is refused.
 */
export async function resolveInventoryOrganizationId(
  prisma: PrismaService,
  ctx: InventoryActorContext,
  requested?: string,
): Promise<string> {
  if (requested) {
    const org = await prisma.organizations.findFirst({
      where: { id: requested, tenant_id: ctx.tenantId },
      select: { id: true },
    });
    if (!org) throw new NotFoundException('School not found');
    if (!scopeCoversOrganization(ctx.scope, requested)) {
      throw new ForbiddenException('You do not manage stock for that school');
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
