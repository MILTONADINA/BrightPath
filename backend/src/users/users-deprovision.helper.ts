import { ConflictException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { assertActorCanMutateRole } from '../auth/role-mutation-policy';
import { assertOwnerRemainsAfterUserRemoval } from '../auth/tenant-owner-continuity.guard';
import { revokeAllUserSessions } from '../auth/session-tracking.helper';

const SERIALIZABLE_ATTEMPTS = 3;

/** Fail closed if the actor cannot revoke every tenant role held by target. */
export async function assertActorCanDeprovision(
  prisma: Pick<PrismaService, 'user_roles'>,
  tenantId: string,
  actorUserId: string,
  targetUserId: string,
): Promise<void> {
  const [actorRoleRows, targetRoles] = await Promise.all([
    prisma.user_roles.findMany({
      // prisma-scan-allow-unbounded: distinct roles for one actor in one tenant form a bounded enum set.
      where: { user_id: actorUserId, tenant_id: tenantId },
      select: { role: true },
      distinct: ['role'],
    }),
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
  const actorRoles = actorRoleRows.map(({ role }) => role);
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
  actorUserId: string,
) {
  let attempts = 0;
  for (;;) {
    try {
      return await prisma.$transaction(
        async (tx) => {
          const now = new Date();
          await assertActorCanDeprovision(tx, tenantId, actorUserId, id);
          await assertOwnerRemainsAfterUserRemoval(tx, tenantId, id);
          // tenant-scoped: a user may legitimately hold roles in another tenant.
          await tx.user_roles.deleteMany({
            where: { user_id: id, tenant_id: tenantId },
          });

          // Global identity state may change only after the tenant role removal has
          // proven that no legitimate grant remains anywhere else.
          const [remainingRoleCount, survivingMembership] = await Promise.all([
            tx.user_roles.count({ where: { user_id: id } }),
            tx.user_roles.findFirst({
              where: { user_id: id, tenant_id: { not: null } },
              select: { tenant_id: true, organization_id: true },
              // A shared identity has one active profile context. Pick a stable
              // surviving membership so every request resolves the same tenant.
              orderBy: { id: 'asc' },
            }),
          ]);
          const globallyDisabled = remainingRoleCount === 0;
          const profile = globallyDisabled
            ? await tx.profiles.update({
                where: { id },
                data: {
                  status: 'archived',
                  archived_at: now,
                  updated_at: now,
                },
              })
            : await tx.profiles.update({
                where: { id },
                data: {
                  // SupabaseStrategy resolves every protected request through
                  // profiles.tenant_id. Leaving the departed tenant here strands
                  // a valid cross-tenant membership. A global-only survivor
                  // intentionally receives a null tenant context.
                  tenant_id: survivingMembership?.tenant_id ?? null,
                  organization_id: survivingMembership?.organization_id ?? null,
                  school_id: survivingMembership?.organization_id ?? null,
                  updated_at: now,
                },
              });

          await revokeAllUserSessions(tx, id, {
            ...(globallyDisabled ? {} : { tenantId }),
            now,
            transactionClient: true,
          });
          return profile;
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
      );
    } catch (error) {
      attempts += 1;
      const retryable =
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2034';
      if (!retryable) throw error;
      if (attempts >= SERIALIZABLE_ATTEMPTS) {
        throw new ConflictException(
          'User access changed concurrently; retry the request',
        );
      }
    }
  }
}
