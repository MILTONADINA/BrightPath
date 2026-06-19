import { PrismaService } from '../prisma/prisma.service';

/**
 * Resolve the caller's role strings within a tenant from public.user_roles.
 *
 * Used by the M-Pesa status read (R7-26) to family-scope a PARENT/STUDENT-only
 * caller to their own/child students. Deriving the roles from the DB (rather
 * than trusting a forwarded list) keeps the IDOR guard correct even when a
 * caller path supplies an empty/absent roles array — an empty array would
 * otherwise be treated as "staff, no restriction" by resolveAccessibleStudentIds.
 *
 * The catalogue of roles a single user holds in one tenant is inherently small;
 * the explicit take satisfies the unbounded-query gate.
 */
export async function resolveCallerRoles(
  prisma: PrismaService,
  userId: string,
  tenantId: string,
): Promise<string[]> {
  const rows = await prisma.user_roles.findMany({
    where: { user_id: userId, tenant_id: tenantId },
    select: { role: true },
    take: 50,
  });
  return rows.map((r) => r.role);
}
