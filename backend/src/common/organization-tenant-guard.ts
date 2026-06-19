import { NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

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
  organizationId?: string | null,
): Promise<void> {
  if (!organizationId) return;
  const org = await prisma.organizations.findFirst({
    where: { id: organizationId, tenant_id: tenantId },
    select: { id: true },
  });
  if (!org) throw new NotFoundException('Organization not found');
}

/**
 * Resolve the `organization_id` for a NOT-NULL org FK that the client must NOT
 * be trusted to supply — stamps it from the caller's tenant. Mirrors the
 * tenant→org resolution in activities-core / course-materials. Throws 404 when
 * the tenant has no organization (a misconfigured tenant), which is the same
 * fail-closed behaviour those services use, rather than letting a NULL hit the
 * NOT-NULL column and surface as an opaque 500.
 */
export async function resolveTenantOrganizationId(
  prisma: PrismaService,
  tenantId: string,
): Promise<string> {
  const org = await prisma.organizations.findFirst({
    where: { tenant_id: tenantId },
    select: { id: true },
  });
  if (!org) throw new NotFoundException('Organization not found for tenant');
  return org.id;
}
