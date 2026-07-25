import { PrismaService } from '../prisma/prisma.service';

/**
 * De-provision a user (DELETE /users/:id).
 *
 * A bare `profiles.delete` is NOT a de-provisioning primitive: `user_roles`
 * and `user_sessions` FK `auth_users`, not `profiles`, so they survive the
 * profile delete — and SupabaseStrategy's disabled-account gate keys off
 * `profiles.status`, which no longer exists to gate on. A "deleted" user then
 * keeps authenticating with their surviving role rows.
 *
 * Instead, in one transaction: archive the profile (status `archived` is one
 * of SupabaseStrategy's DISABLED_STATUSES, so the next request 401s), drop the
 * user's role grants in this tenant, and end their active sessions.
 */
export async function deprovisionProfile(
  prisma: PrismaService,
  tenantId: string,
  id: string,
) {
  return prisma.$transaction(async (tx) => {
    const profile = await tx.profiles.update({
      where: { id },
      data: { status: 'archived', archived_at: new Date() },
    });
    // tenant-scoped: a user may legitimately hold roles in another tenant.
    await tx.user_roles.deleteMany({
      where: { user_id: id, tenant_id: tenantId },
    });
    await tx.user_sessions.updateMany({
      where: { user_id: id, is_active: true },
      data: { is_active: false, ended_at: new Date() },
    });
    return profile;
  });
}
