import { Prisma } from '@prisma/client';
import { bumpPrincipalAuthority } from '../tenancy-lifecycle/authority-generation-bump.helper';
import { recordNativeSessionEnds } from '../auth/native-custody-session-end.helper';
import { endInertPlatformGrants } from '../auth/role-grants/platform-grant-ending.helper';
import { declareProfileTenantBinding } from '../common/profile-tenant-binding.helper';
import { revokeBffSessionsForScope } from '../auth/web-credentials/bff-revocation.helper';
import {
  canonicalErasureSurvivor,
  endErasedTenantGrants,
} from './gdpr-canonical-membership.helper';

/**
 * The tenant-projected erasure receipt.
 *
 * INV-TENANCY-001 (class IDENTITY_LIFECYCLE): every field is a fact about THIS
 * tenant's erasure, so the response is byte-identical whether or not the
 * identity keeps a grant in another tenant. The global-disable decision below
 * is a cross-tenant fact and is returned only as `globallyDisabled`, which the
 * service uses to finish the cross-tenant work and never copies into the
 * response or a tenant audit row.
 */
export type IdentityErasureResult = {
  rolesRevoked: number;
  sessionsRevoked: number;
  preferencesCleared: number;
  /** Server-internal only: never returned or logged for the tenant actor. */
  globallyDisabled: boolean;
};

export async function eraseIdentityAccess(
  tx: Prisma.TransactionClient,
  userId: string,
  tenantId: string,
  anonymizedHash: string,
  now: Date,
  actorUserId?: string,
): Promise<IdentityErasureResult> {
  // Lock the identity that every role references. A concurrent role grant must
  // wait until this transaction has decided whether global erasure is safe.
  await tx.$queryRaw(Prisma.sql`
    SELECT id FROM auth.users WHERE id = ${userId}::uuid FOR UPDATE
  `);
  // INV-AUTHZ-355: before anything changes the profile's tenant.
  await endInertPlatformGrants(tx, {
    userId,
    actorId: actorUserId ?? userId,
    reason: 'gdpr_erasure',
  });
  const roles = await tx.user_roles.deleteMany({
    where: { user_id: userId, tenant_id: tenantId },
  });
  await endErasedTenantGrants(tx, userId, tenantId, now, actorUserId);
  // FR-003: erased roles stop authorizing at the next request.
  await bumpPrincipalAuthority(tx, {
    tenantId,
    principalId: userId,
    reason: 'ROLE',
    actorUserId: null,
  });
  // INV-TENANCY-001 (class IDENTITY_LIFECYCLE): deliberately cross-tenant READ.
  // Erasure must disable the identity once its last grant anywhere is gone, or
  // an erased person keeps a live login; the answer never reaches the response.
  const remaining = await tx.user_roles.count({ where: { user_id: userId } });
  const canonicalSurvivor = await canonicalErasureSurvivor(tx, userId);
  const globallyDisabled = remaining === 0 && canonicalSurvivor === null;

  // Tenant-scoped effects run FIRST and in both branches, so the receipt counts
  // the same rows whether or not a grant survives elsewhere.
  const sessions = await tx.user_sessions.updateMany({
    where: { user_id: userId, tenant_id: tenantId, is_active: true },
    data: { is_active: false, ended_at: now, updated_at: now },
  });
  // ADR-012 F18: each native-bound session ended here is audited in this tx.
  await recordNativeSessionEnds(tx, {
    userId,
    tenantId,
    endedAt: now,
    actor: 'SERVER_POLICY',
  });
  const preferences = await tx.notification_preferences.deleteMany({
    where: { user_id: userId, tenant_id: tenantId },
  });

  await declareProfileTenantBinding(tx, 'gdpr_erasure');
  await revokeBffSessionsForScope(
    tx,
    userId,
    globallyDisabled ? undefined : tenantId,
  );

  if (!globallyDisabled) {
    const survivor =
      canonicalSurvivor ??
      (await tx.user_roles.findFirst({
        where: { user_id: userId, tenant_id: { not: null } },
        select: { tenant_id: true, organization_id: true },
        orderBy: { id: 'asc' },
      }));
    await tx.profiles.updateMany({
      // Only the context being left may move. Non-current and NULL contexts
      // stay put: GDPR is not a permitted NULL-first-binding ceremony.
      where: { id: userId, tenant_id: tenantId },
      data: {
        tenant_id: survivor?.tenant_id ?? null,
        organization_id: survivor?.organization_id ?? null,
        school_id: survivor?.organization_id ?? null,
        updated_at: now,
      },
    });
    return {
      rolesRevoked: roles.count,
      sessionsRevoked: sessions.count,
      preferencesCleared: preferences.count,
      globallyDisabled,
    };
  }

  // No grant remains anywhere: the identity is being disabled globally, which
  // is the ONLY condition under which this flow writes across tenants.
  await tx.profiles.updateMany({
    where: { id: userId },
    data: {
      tenant_id: null,
      organization_id: null,
      school_id: null,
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
  // The tenant's sessions are already ended above; this second pass reaches
  // only other tenants' rows and is deliberately NOT counted in the receipt.
  await tx.user_sessions.updateMany({
    where: { user_id: userId, is_active: true },
    data: { is_active: false, ended_at: now, updated_at: now },
  });
  await recordNativeSessionEnds(tx, {
    userId,
    endedAt: now,
    actor: 'SERVER_POLICY',
  });
  await tx.$executeRaw(Prisma.sql`
    DELETE FROM auth.sessions WHERE user_id = ${userId}::uuid
  `);
  await tx.auth_users.updateMany({
    where: { id: userId },
    data: { banned_until: new Date('9999-12-31T23:59:59.000Z') },
  });
  await Promise.all([
    tx.notification_preferences.deleteMany({ where: { user_id: userId } }),
    tx.user_accessibility_preferences.deleteMany({
      where: { user_id: userId },
    }),
    tx.user_locale_preferences.deleteMany({ where: { user_id: userId } }),
  ]);
  return {
    rolesRevoked: roles.count,
    sessionsRevoked: sessions.count,
    preferencesCleared: preferences.count,
    globallyDisabled,
  };
}
