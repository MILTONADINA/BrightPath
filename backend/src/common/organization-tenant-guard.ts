import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  assertScopeCoversOrganization,
  resolveActorCapabilityOrganizationScope,
} from './organization-scope.helper';

/**
 * R42-02: validate a client-supplied `organization_id` FK (which points at the
 * cross-tenant `organizations` table) belongs to the caller's tenant BEFORE the
 * row is written.
 *
 * Prisma runs with the DB role that BYPASSES RLS, and the DB FK constraint only
 * requires the referenced organization to exist in SOME tenant. Without this
 * guard a tenant-A ADMIN could POST a transport vehicle/driver/route, a library
 * book, or an academic program whose `organization_id` (a required `@IsUUID`
 * body field) points at another tenant's organization — the row is stamped
 * tenant_id=A but references a foreign organization, leaking that organization's
 * existence/structure and corrupting downstream org-scoped reporting. Mirrors
 * assertClassFksInTenant (R18-01) and assertAssetFksInTenant (R21-01). A
 * null/undefined value is allowed (the field is optional / defaulted elsewhere).
 *
 * Lives in its own file so each create service stays under the backend god-file
 * line limit.
 */
export async function assertOrganizationInTenant(
  prisma: PrismaService,
  tenantId: string,
  organizationId: string | null | undefined,
  actorUserId: string,
  capabilityRoles: readonly string[],
): Promise<void> {
  if (!actorUserId) {
    throw new ForbiddenException(
      'Cannot resolve the caller for an organization-scoped operation',
    );
  }
  if (organizationId === null || organizationId === undefined) return;
  // An empty string is not "no school": it would skip the school check below.
  if (typeof organizationId !== 'string' || !organizationId.trim()) {
    throw new BadRequestException('organization_id must not be empty');
  }
  const org = await prisma.organizations.findFirst({
    where: { id: organizationId, tenant_id: tenantId },
    select: { id: true },
  });
  if (!org) throw new NotFoundException('Organization not found');
  // INV-TENANCY-002: belonging to the tenant is NOT belonging to the caller's
  // school. When the caller is named, the org FK must also be covered by a role
  // row of THEIRS — otherwise a school-A librarian/admin stamps rows into, or
  // reads rows out of, school B on school-A authority.
  const scope = await resolveActorCapabilityOrganizationScope(
    prisma,
    tenantId,
    actorUserId,
    capabilityRoles,
  );
  assertScopeCoversOrganization(scope, organizationId, 'that school');
}

/**
 * The fail-closed form of the guard: the caller MUST be named, so a
 * client-supplied `organization_id` can never be accepted on the authority of a
 * role row from a different school. The underlying guard also requires the
 * actor; there is no tenant-only
 * compatibility form because it would preserve the exact cross-school bypass
 * this helper exists to close.
 */
export async function assertOrganizationAccessibleToActor(
  prisma: PrismaService,
  tenantId: string,
  actorUserId: string,
  organizationId: string | null | undefined,
  capabilityRoles: readonly string[],
): Promise<void> {
  if (!actorUserId) {
    throw new ForbiddenException(
      'Cannot resolve the caller for an organization-scoped write',
    );
  }
  await assertOrganizationInTenant(
    prisma,
    tenantId,
    organizationId,
    actorUserId,
    capabilityRoles,
  );
}

/**
 * Resolve the organization a caller's own work belongs to.
 *
 * `resolveTenantOrganizationId` below answers "any organization in this tenant",
 * which silently files a multi-school tenant's row under whichever school the
 * database returned first. This form uses the caller's role rows:
 *  - exactly one school in scope → that school;
 *  - tenant-wide caller in a single-organization tenant → that organization;
 *  - anything ambiguous → refuse, rather than invent a school for the row.
 */
export async function resolveActorCapabilityOrganizationId(
  prisma: PrismaService,
  tenantId: string,
  actorUserId: string,
  capabilityRoles: readonly string[],
): Promise<string> {
  const scope = await resolveActorCapabilityOrganizationScope(
    prisma,
    tenantId,
    actorUserId,
    capabilityRoles,
  );
  if (!scope.tenantWide && scope.organizationIds.length === 1) {
    const organizationId = scope.organizationIds[0];
    const organization = await prisma.organizations.findFirst({
      where: { id: organizationId, tenant_id: tenantId },
      select: { id: true },
    });
    if (!organization) throw new NotFoundException('Organization not found');
    return organization.id;
  }
  const organizations = await prisma.organizations.findMany({
    where: { tenant_id: tenantId },
    select: { id: true },
    take: 2,
  });
  if (organizations.length === 1) return organizations[0].id;
  if (organizations.length === 0) {
    throw new NotFoundException('Organization not found for tenant');
  }
  throw new ForbiddenException(
    'This tenant holds several schools; name the school this record belongs to',
  );
}

/**
 * Resolve the only non-group leaf for legacy paths that have no actor scope.
 * A group root is never an operational default, and more than one leaf is
 * ambiguous, so this helper fails closed instead of choosing query-order state.
 * New writes should use resolveActorCapabilityOrganizationId whenever an actor
 * identity is available.
 */
export async function resolveTenantOrganizationId(
  prisma: PrismaService,
  tenantId: string,
): Promise<string> {
  const organizations = await prisma.organizations.findMany({
    where: { tenant_id: tenantId, type: { not: 'group' } },
    select: { id: true },
    take: 2,
  });
  if (organizations.length === 0) {
    throw new NotFoundException('School organization not found for tenant');
  }
  if (organizations.length > 1) {
    throw new ForbiddenException(
      'This tenant holds several schools; the school scope is required',
    );
  }
  return organizations[0].id;
}
