import { NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

/**
 * R15-01: assert a client-supplied HOD user id (the `hod_id` / `user_id` FK on
 * hod_assignments) belongs to the caller's tenant BEFORE the row is created.
 *
 * `hod_assignments.user_id` references the GLOBAL `auth_users` table, so the DB
 * FK only checks the user EXISTS somewhere — not that they belong to the
 * caller's tenant. Prisma runs with the DB role that BYPASSES RLS, so an
 * unvalidated `hod_id` lets a principal bind a foreign-tenant user as Head of
 * Department in their own tenant (the row is stamped with the caller's
 * tenant_id). That foreign user then surfaces in tenant-scoped HOD audit /
 * orphaned-HOD / delegation views.
 *
 * Membership is established by ANY tenant-scoped signal for that user:
 *   - a `user_roles` row in the tenant (the orphaned-HOD read uses this), OR
 *   - a `staff` row in the tenant (a HOD is a staff member), OR
 *   - a `profiles` row in the tenant (mirrors the round-11 hod-delegation
 *     `profiles.findFirst({ id, tenant_id })` delegate check).
 * Resolving across all three avoids false 404s for a legitimate member whose
 * row happens to live in only one of those tables, while still rejecting any id
 * with no tenant footprint at all.
 *
 * Lives in its own file so PrincipalHodService stays under the backend
 * god-file limit, mirroring the round-14 university-fk-guards pattern.
 */
export async function assertHodUserInTenant(
  prisma: PrismaService,
  tenantId: string,
  userId: string,
): Promise<void> {
  const [role, staff, profile] = await Promise.all([
    prisma.user_roles.findFirst({
      where: { user_id: userId, tenant_id: tenantId },
      select: { id: true },
    }),
    prisma.staff.findFirst({
      where: { user_id: userId, tenant_id: tenantId },
      select: { id: true },
    }),
    prisma.profiles.findFirst({
      where: { id: userId, tenant_id: tenantId },
      select: { id: true },
    }),
  ]);

  if (!role && !staff && !profile) {
    throw new NotFoundException('User not found in tenant');
  }
}
