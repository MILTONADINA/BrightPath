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
import { normalizeRole, ROLE_ALIASES, type AppRole } from '../auth/app-roles';
import type { PrismaService } from '../prisma/prisma.service';

/** The least a caller's grants need: their role rows, scoped by tenant. */
type RoleReader = {
  user_roles: Pick<PrismaService['user_roles'], 'findMany'>;
};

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
  const allowedRoles = new Set(
    allowed.map((role) => ROLE_ALIASES[role] ?? role),
  );
  const storedRoles = [
    ...allowedRoles,
    ...Object.entries(ROLE_ALIASES)
      .filter(([, canonical]) => allowedRoles.has(canonical))
      .map(([alias]) => alias),
  ];
  const rows = await prisma.user_roles.findMany({
    // prisma-scan-allow-unbounded: INV-TRUTH-004/INV-TENANCY-002 require
    // every qualifying school grant; a cap would silently omit authority.
    where: {
      user_id: userId,
      tenant_id: tenantId,
      organization_id: { not: null },
      role: { in: storedRoles, mode: 'insensitive' },
    },
    select: { role: true, organization_id: true },
  });
  const leaves = new Set<string>();
  for (const row of rows) {
    const role = normalizeRole(row.role);
    if (!role || !allowedRoles.has(role)) continue;
    if (row.organization_id !== null) leaves.add(row.organization_id);
  }
  return leaves;
}
