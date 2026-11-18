import { Prisma } from '@prisma/client';
import { bumpPrincipalAuthority } from '../tenancy-lifecycle/authority-generation-bump.helper';

export type IdentityErasureResult = {
  scope: 'tenant' | 'global';
  profileAnonymized: boolean;
  rolesRevoked: number;
  sessionsRevoked: number;
  preferencesCleared: number;
};

export async function eraseIdentityAccess(
  tx: Prisma.TransactionClient,
  userId: string,
  tenantId: string,
  anonymizedHash: string,
  now: Date,
): Promise<IdentityErasureResult> {
  // Lock the identity that every role references. A concurrent role grant must
  // wait until this transaction has decided whether global erasure is safe.
  await tx.$queryRaw(Prisma.sql`
    SELECT id FROM auth.users WHERE id = ${userId}::uuid FOR UPDATE
  `);
  const roles = await tx.user_roles.deleteMany({
    where: { user_id: userId, tenant_id: tenantId },
  });
  // FR-003: erased roles stop authorizing at the next request.
  await bumpPrincipalAuthority(tx, { tenantId, principalId: userId, reason: 'ROLE', actorUserId: null });
  const remaining = await tx.user_roles.count({ where: { user_id: userId } });
  if (remaining > 0) {
    const survivor = await tx.user_roles.findFirst({
      where: { user_id: userId, tenant_id: { not: null } },
      select: { tenant_id: true, organization_id: true },
      orderBy: { id: 'asc' },
    });
    await tx.profiles.updateMany({
      where: { id: userId },
      data: {
        tenant_id: survivor?.tenant_id ?? null,
        organization_id: survivor?.organization_id ?? null,
        school_id: survivor?.organization_id ?? null,
        updated_at: now,
      },
    });
    const sessions = await tx.user_sessions.updateMany({
      where: { user_id: userId, tenant_id: tenantId, is_active: true },
      data: { is_active: false, ended_at: now, updated_at: now },
    });
    const preferences = await tx.notification_preferences.deleteMany({
      where: { user_id: userId, tenant_id: tenantId },
    });
    return {
      scope: 'tenant',
      profileAnonymized: false,
      rolesRevoked: roles.count,
      sessionsRevoked: sessions.count,
      preferencesCleared: preferences.count,
    };
  }

  const profile = await tx.profiles.updateMany({
    where: { id: userId },
    data: {
      full_name: `ERASED_${anonymizedHash}`,
      email: `erased_${anonymizedHash}@redacted.invalid`,
      phone: null,
      gender: null,
      avatar_url: null,
      consents: {},
      status: 'disabled',
      archived_at: now,
      updated_at: now,
    },
  });
  const sessions = await tx.user_sessions.updateMany({
    where: { user_id: userId, is_active: true },
    data: { is_active: false, ended_at: now, updated_at: now },
  });
  await tx.$executeRaw(Prisma.sql`
    DELETE FROM auth.sessions WHERE user_id = ${userId}::uuid
  `);
  await tx.auth_users.updateMany({
    where: { id: userId },
    data: { banned_until: new Date('9999-12-31T23:59:59.000Z') },
  });
  const [notifications, accessibility, locale] = await Promise.all([
    tx.notification_preferences.deleteMany({ where: { user_id: userId } }),
    tx.user_accessibility_preferences.deleteMany({
      where: { user_id: userId },
    }),
    tx.user_locale_preferences.deleteMany({ where: { user_id: userId } }),
  ]);
  return {
    scope: 'global',
    profileAnonymized: profile.count === 1,
    rolesRevoked: roles.count,
    sessionsRevoked: sessions.count,
    preferencesCleared:
      notifications.count + accessibility.count + locale.count,
  };
}
