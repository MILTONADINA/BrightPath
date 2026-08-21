import { PrismaService } from '../prisma/prisma.service';
import { normalizeRole } from '../auth/app-roles';
import { PAYMENT_ROUTE_ROLES } from './payment-route-roles';

const PAYMENT_ROUTE_ROLE_SET = new Set<string>(PAYMENT_ROUTE_ROLES);

/**
 * Resolve the caller's role strings within a tenant from public.user_roles.
 *
 * Used by the M-Pesa status read (R7-26) to family-scope a PARENT/STUDENT-only
 * caller to their own/child students. Deriving the roles from the DB (rather
 * than trusting a forwarded list) keeps the IDOR guard correct even when a
 * caller path supplies an empty/absent roles array — an empty array would
 * otherwise be treated as "staff, no restriction" by resolveAccessibleStudentIds.
 *
 */
export async function resolveCallerRoles(
  prisma: PrismaService,
  userId: string,
  tenantId: string,
): Promise<string[]> {
  const rows = await prisma.user_roles.findMany({
    // prisma-scan-allow-unbounded: INV-TRUTH-004 requires every capability;
    // DISTINCT bounds the complete result by the finite application-role set,
    // regardless of duplicate role bindings across the tenant's schools.
    where: { user_id: userId, tenant_id: tenantId },
    select: { role: true },
    distinct: ['role'],
  });
  return rows.map((r) => r.role);
}

/**
 * Use RolesGuard's exact route match when a controller supplied it. Direct
 * service callers (primarily jobs/tests) may omit that context, in which case
 * resolve from storage but discard roles that the payment route itself would
 * reject. An explicitly supplied empty list stays empty and therefore fails
 * closed; it must never trigger the fallback.
 */
export async function resolvePaymentAuthorizedRoles(
  prisma: PrismaService,
  userId: string,
  tenantId: string,
  authorizedRoles?: string[],
): Promise<string[]> {
  const roles =
    authorizedRoles ?? (await resolveCallerRoles(prisma, userId, tenantId));
  return roles
    .map((role) => normalizeRole(role))
    .filter(
      (role): role is NonNullable<typeof role> =>
        role !== null && PAYMENT_ROUTE_ROLE_SET.has(role),
    );
}
