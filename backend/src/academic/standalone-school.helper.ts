/**
 * Feature 31 FR-003: the one definition of a standalone school. Year creation
 * uses the root test; writing the school-less `terms` rows also needs that no
 * other school of the tenant exists to read them (BM-156).
 */
import type { Prisma } from '@prisma/client';

/** INV-TENANCY-098: the school is itself the tenant root. Locks its row. */
export async function isStandaloneRootSchool(
  tx: Pick<Prisma.TransactionClient, '$queryRaw'>,
  tenantId: string,
  organizationId: string,
): Promise<boolean> {
  const roots = await tx.$queryRaw<{ id: string }[]>`
    SELECT id FROM public.organizations
    WHERE tenant_id = ${tenantId}::uuid AND id = ${organizationId}::uuid
      AND parent_organization_id IS NULL AND type = 'school'
      AND is_active = true AND archived_at IS NULL
    FOR UPDATE`;
  return roots.length === 1;
}

/** A standalone root school with no other active school beside it. */
export async function isOnlySchool(
  tx: Pick<Prisma.TransactionClient, '$queryRaw' | 'organizations'>,
  tenantId: string,
  organizationId: string,
): Promise<boolean> {
  if (!(await isStandaloneRootSchool(tx, tenantId, organizationId)))
    return false;
  const others = await tx.organizations.count({
    where: {
      tenant_id: tenantId,
      id: { not: organizationId },
      type: { not: 'group' },
      // The flag is nullable; an unset one is not an inactive school.
      OR: [{ is_active: true }, { is_active: null }],
      archived_at: null,
    },
  });
  return others === 0;
}
