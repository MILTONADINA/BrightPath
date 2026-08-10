import { PrismaService } from '../prisma/prisma.service';
import { assertActorCanMutateRole } from '../auth/role-mutation-policy';
import { resolveInviterRoles } from '../onboarding/invitation-role-ceiling';
import { assertOwnerRemainsAfterUserRemoval } from '../auth/tenant-owner-continuity.guard';
import { revokeAllUserSessions } from '../auth/session-tracking.helper';

/** Fail closed if the actor cannot revoke every tenant role held by target. */
export async function assertActorCanDeprovision(
  prisma: PrismaService,
  tenantId: string,
  actorUserId: string,
  targetUserId: string,
): Promise<void> {
  const [actorRoles, targetRoles] = await Promise.all([
    resolveInviterRoles(prisma, tenantId, actorUserId),
    prisma.user_roles.findMany({
      // prisma-scan-allow-unbounded: this distinct authorization catalogue must
      // include every role before the uncapped tenant-role deletion below.
      where: { user_id: targetUserId, tenant_id: tenantId },
      select: { role: true },
      // A user can hold the same role in more than 100 organizations. This
      // authorization scan must cover every distinct role before the uncapped
      // delete below; an arbitrary page can omit a protected OWNER grant.
      distinct: ['role'],
    }),
  ]);
  for (const { role } of targetRoles) {
    assertActorCanMutateRole(actorRoles, role);
  }
}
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
    const now = new Date();
    await assertOwnerRemainsAfterUserRemoval(tx, tenantId, id);
    // tenant-scoped: a user may legitimately hold roles in another tenant.
    await tx.user_roles.deleteMany({
      where: { user_id: id, tenant_id: tenantId },
    });

    // Global identity state may change only after the tenant role removal has
    // proven that no legitimate grant remains anywhere else.
    const remainingRoleCount = await tx.user_roles.count({
      where: { user_id: id },
    });
    const globallyDisabled = remainingRoleCount === 0;
    const profile = globallyDisabled
      ? await tx.profiles.update({
          where: { id },
          data: { status: 'archived', archived_at: now, updated_at: now },
        })
      : await tx.profiles.findUnique({ where: { id } });

    await revokeAllUserSessions(tx, id, {
      ...(globallyDisabled ? {} : { tenantId }),
      now,
      transactionClient: true,
    });
    return profile;
  });
}
