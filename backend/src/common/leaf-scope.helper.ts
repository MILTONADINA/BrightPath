/**
 * Leaf-school authority of a caller (ADR-006 section 5, SCHOOL-SCOPE-AC-008).
 *
 * The leaves where a principal holds one of the allowed roles are exactly the
 * non-null `organization_id` values of their `user_roles` rows. A role row with
 * a NULL `organization_id` is legacy migration debt: it is never a wildcard and
 * never a grant, so it contributes no leaf (not even the caller's own). A
 * tenant-wide actor needs an explicit server-validated scope discriminant that
 * does not exist yet; until it does, every school-confidential operation
 * fails closed for a NULL row instead of widening to the whole tenant.
 *
 * Prisma connects as service_role and bypasses RLS, so this predicate is the
 * authoritative boundary for the staff work, time and leave operations.
 */
import { normalizeRole, type AppRole } from '../auth/app-roles';
import type { PrismaService } from '../prisma/prisma.service';

/** The least a caller's grants need: their role rows, scoped by tenant. */
type RoleReader = Pick<PrismaService, 'user_roles'>;

/**
 * The leaf schools (non-null organization ids) where `userId` holds one of
 * `allowed` in the tenant. Unknown role names and NULL scopes grant nothing.
 */
export async function managedLeaves(
  prisma: RoleReader,
  tenantId: string,
  userId: string,
  allowed: readonly AppRole[],
): Promise<ReadonlySet<string>> {
  const rows = await prisma.user_roles.findMany({
    where: { user_id: userId, tenant_id: tenantId },
    select: { role: true, organization_id: true },
    take: 100,
  });
  const leaves = new Set<string>();
  for (const row of rows) {
    const role = normalizeRole(row.role);
    if (!role || !allowed.includes(role)) continue;
    if (row.organization_id !== null) leaves.add(row.organization_id);
  }
  return leaves;
}
