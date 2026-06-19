import { NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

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
        where: { id: fks.assigned_to, tenant_id: tenantId, deleted_at: null },
        select: { id: true },
      }),
      'Staff member not found',
    );

  await Promise.all(checks);
}
