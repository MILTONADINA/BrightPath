import type { Prisma } from '@prisma/client';
import type { PrismaService } from '../prisma/prisma.service';
import { revokeAllUserSessions } from './session-tracking.helper';
import { recordProviderRevokeOwed } from './provider-session-revoke-owed.helper';

/**
 * Feature 42 FR-016 (BP-SESSION-REVOKE-001): the fence a credential recovery
 * or change commits BEFORE the provider credential is written.
 *
 * One transaction:
 *  - the identity-wide bearer cutoff and every tracked device session, and
 *    through revokeBffSessionsForScope every BFF session of the identity
 *    (revokeAllUserSessions without a tenant: a password is an identity
 *    credential, so its sessions end in every tenant);
 *  - every remembered (trusted) device of the identity. No document defines
 *    what recovery does to `trusted_devices`, so this is the deny-by-default
 *    choice: a device that was trusted to skip the second factor must not
 *    keep doing so after the credential it was trusted alongside was
 *    recovered or changed. The user re-trusts it after signing in again;
 *  - the durable "provider revoke owed" fact (FR-015: "ambiguous provider
 *    logout reconciled"), retried by the job drain and by a replay of the
 *    completed recovery, bounded by this fence's cutoff
 *    (provider-session-revoke-owed.helper). The provider delete itself stays
 *    OUTSIDE this transaction: a provider-side fault must never block a fence.
 *
 * Only access is narrowed: no principal history is deleted. A failure rolls
 * the whole fence back and throws, so the caller must not change the
 * credential.
 */
export async function fenceCredentialChange(
  prisma: Pick<PrismaService, '$transaction'>,
  userId: string,
): Promise<{ count: number }> {
  return prisma.$transaction(async (tx: Prisma.TransactionClient) => {
    const now = new Date();
    const ended = await revokeAllUserSessions(tx, userId, {
      now,
      transactionClient: true,
      custodyActor: 'SERVER_POLICY',
    });
    await clearTrustedDevicesInTransaction(tx, userId);
    await recordProviderRevokeOwed(tx, {
      authUserId: userId,
      cutoffMs: now.getTime(),
      keepSessionId: null,
    });
    return ended;
  });
}

/** The trusted-device half of the fence, for callers that own the transaction. */
export async function clearTrustedDevicesInTransaction(
  tx: Pick<Prisma.TransactionClient, 'trusted_devices'>,
  userId: string,
): Promise<void> {
  await tx.trusted_devices.deleteMany({ where: { user_id: userId } });
}
