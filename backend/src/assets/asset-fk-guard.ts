import { BadRequestException, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

/**
 * Create-path FK guard: validates the supplied asset FKs are in-tenant (as
 * assertAssetFksInTenant) AND resolves the required organization_id. The portal
 * AssetForm never submits organization_id, and the old create path defaulted it
 * to a nil-UUID sentinel that references no organizations row — so every portal
 * asset create hit a P2003 FK violation → 500. Here a missing org is resolved
 * from the caller's own tenant; a missing (also-required) category is rejected.
 */
export async function assertAndResolveAssetFks(
  prisma: PrismaService,
  tenantId: string,
  userId: string,
  fks: AssetFkInput,
): Promise<{ asset_category_id: string; organization_id: string }> {
  await assertAssetFksInTenant(prisma, tenantId, fks);
  if (!fks.asset_category_id)
    throw new BadRequestException('asset_category_id is required');
  let organization_id = fks.organization_id ?? undefined;
  if (!organization_id) {
    const profile = await prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true, organization_id: true, status: true },
    });
    if (
      profile?.tenant_id !== tenantId ||
      profile.status !== 'active' ||
      !profile.organization_id
    ) {
      throw new BadRequestException(
        'organization_id is required when the caller has no active organization',
      );
    }
    const org = await prisma.organizations.findFirst({
      where: {
        id: profile.organization_id,
        tenant_id: tenantId,
        is_active: true,
      },
      select: { id: true },
    });
    if (!org) throw new NotFoundException('Caller organization is not active');
    organization_id = org.id;
  }
  return { asset_category_id: fks.asset_category_id, organization_id };
}

/**
 * R21-01: validate the client-supplied FKs on an `assets` write
 * (`asset_category_id` → asset_categories, `organization_id` → organizations,
 * `assigned_to` → staff) belong to the caller's tenant BEFORE the row is
 * written.
 *
 * Prisma runs with the DB role that BYPASSES RLS and the DB FK constraint only
 * requires the referenced row to exist in SOME tenant. Without this guard a
 * tenant-A ADMIN could POST/assign an asset whose `asset_category_id` (or
 * `organization_id`) points at another tenant's row — the asset is stamped
 * tenant_id=A but references a foreign category. AssetsReadsService.findAll /
 * findOne then eagerly `include: { asset_categories: true }` with NO tenant
 * predicate on that join, leaking the foreign tenant's category_name/description
 * back to tenant A on every list/detail read. Likewise `assigned_to` would point
 * at a foreign staff member. Mirrors assertClassFksInTenant (R18-01) and
 * assertDepartmentFksInTenant (R15-02). A null/undefined value is allowed
 * (clears the field / falls back to the placeholder).
 *
 * Lives in its own file so AssetsService stays under the backend god-file
 * line limit.
 */
export interface AssetFkInput {
  asset_category_id?: string | null;
  organization_id?: string | null;
  assigned_to?: string | null;
}

export async function assertAssetFksInTenant(
  prisma: PrismaService,
  tenantId: string,
  fks: AssetFkInput,
  expectedOrganizationId?: string,
): Promise<void> {
  const checks: Promise<void>[] = [];
  const requireRow = (found: Promise<{ id: string } | null>, message: string) =>
    checks.push(
      found.then((row) => {
        if (!row) throw new NotFoundException(message);
      }),
    );

  if (fks.asset_category_id)
    requireRow(
      prisma.asset_categories.findFirst({
        where: { id: fks.asset_category_id, tenant_id: tenantId },
        select: { id: true },
      }),
      'Asset category not found',
    );
  if (fks.organization_id)
    requireRow(
      prisma.organizations.findFirst({
        where: { id: fks.organization_id, tenant_id: tenantId },
        select: { id: true },
      }),
      'Organization not found',
    );
  if (fks.assigned_to)
    requireRow(
      prisma.staff.findFirst({
        where: {
          id: fks.assigned_to,
          tenant_id: tenantId,
          deleted_at: null,
          ...(expectedOrganizationId
            ? { organization_id: expectedOrganizationId }
            : {}),
        },
        select: { id: true },
      }),
      'Staff member not found',
    );

  await Promise.all(checks);
}
