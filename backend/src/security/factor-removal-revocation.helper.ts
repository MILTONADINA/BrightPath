import { ForbiddenException, Logger, NotFoundException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import type { PrismaService } from '../prisma/prisma.service';
import { revokeAllUserSessions } from '../auth/session-tracking.helper';
import { clearTrustedDevicesInTransaction } from '../auth/credential-change-fence.helper';
import * as owedRevoke from '../auth/provider-session-revoke-owed.helper';
import { SessionElevationStore } from '../auth/web-credentials/session-elevation.store';
import { disableMfaEnrollments } from './security-mfa-applied-schema-write.helper';

type Tx = Prisma.TransactionClient;

/**
 * Feature 42 FR-010 / US-42.4 / FR-016: removing or replacing an
 * authentication factor, changing a password or removing a role ends the
 * affected assurance IN THE SAME TRANSACTION as the change:
 *   - every active purpose-bound elevation of the principal in the scope
 *     (`session_elevations`, through SessionElevationStore);
 *   - every device session and every BFF portal session of the scope
 *     (`revokeAllUserSessions`, which calls revokeBffSessionsForScope).
 * A failure of any part rolls the change back: a factor is never reported
 * removed while a session or elevation it vouched for is still alive.
 * Revocation only narrows access; no principal history row is deleted.
 */
export interface AssurancePrincipal {
  readonly userId: string;
  /** The principal's tenant; null for a tenantless (platform) principal. */
  readonly tenantId: string | null;
}

/**
 * SessionElevationStore opens its own `$transaction`. A Prisma transaction
 * client has none, so this facade makes the store join the caller's
 * transaction: its callback receives the caller's `tx` unchanged.
 */
function joinedTransaction(tx: Tx): PrismaService {
  return {
    $transaction: <T>(fn: (inner: Tx) => Promise<T>) => fn(tx),
  } as unknown as PrismaService;
}

/**
 * Ends elevations and sessions for an identity-level credential change
 * (factor or password). The credential belongs to the identity, not to one
 * tenant, so sessions end identity-wide; elevations are tenant-bound rows and
 * end in the principal's tenant through the store (which also fences that
 * tenant's sessions), then every remaining session of the identity ends.
 */
export async function endIdentityAssuranceInTransaction(
  tx: Tx,
  principal: AssurancePrincipal,
  now: Date = new Date(),
): Promise<void> {
  // A tenant-less platform operator holds tenant = null elevations: end them.
  await new SessionElevationStore(
    joinedTransaction(tx),
  ).endAssuranceOnFactorChange(
    { tenantId: principal.tenantId, userId: principal.userId },
    now.getTime(),
  );
  await revokeAllUserSessions(tx, principal.userId, {
    now,
    transactionClient: true,
    custodyActor: 'SERVER_POLICY',
  });
}

/**
 * FR-016 role removal at the configured (tenant) scope: elevations and
 * sessions of that tenant end; sessions bound to another tenant where the
 * principal keeps a legitimate grant are untouched.
 */
export async function endTenantAssuranceInTransaction(
  tx: Tx,
  principal: { userId: string; tenantId: string },
  now: Date = new Date(),
): Promise<void> {
  await new SessionElevationStore(
    joinedTransaction(tx),
  ).endAssuranceOnFactorChange(
    { tenantId: principal.tenantId, userId: principal.userId },
    now.getTime(),
  );
}

async function principalOf(tx: Tx, userId: string) {
  const profile = await tx.profiles.findUnique({
    where: { id: userId },
    select: { tenant_id: true },
  });
  return { userId, tenantId: profile?.tenant_id ?? null };
}

/**
 * FR-010: disable every factor of the caller (2FA disable) and end their
 * elevations and sessions in one transaction. Ends assurance only when a
 * factor actually changed, so a replayed disable is a no-op.
 */
export async function disableFactorsAndEndAssurance(
  prisma: PrismaService,
  userId: string,
): Promise<Prisma.BatchPayload> {
  if (!userId) throw new ForbiddenException('User context required');
  return prisma.$transaction(async (tx: Tx) => {
    const result = await disableMfaEnrollments(tx as never, userId);
    if (result.count > 0) {
      await endIdentityAssuranceInTransaction(
        tx,
        await principalOf(tx, userId),
      );
    }
    return result;
  });
}

/**
 * FR-010: remove one factor row by id, tenant-scoped through its owner's
 * profile (user_mfa carries no tenant_id), and end the OWNER's elevations and
 * sessions in the same transaction.
 */
export async function removeFactorByIdAndEndAssurance(
  prisma: PrismaService,
  callerId: string,
  mfaId: string,
): Promise<{ success: true }> {
  if (!callerId) throw new ForbiddenException('User context required');
  return prisma.$transaction(async (tx: Tx) => {
    const caller = await tx.profiles.findUnique({
      where: { id: callerId },
      select: { tenant_id: true },
    });
    if (!caller?.tenant_id)
      throw new ForbiddenException('Tenant context required');
    const factor = await tx.user_mfa.findUnique({
      where: { id: mfaId },
      select: { id: true, user_id: true },
    });
    if (!factor) throw new NotFoundException('MFA method not found');
    const owner = await tx.profiles.findFirst({
      where: { id: factor.user_id, tenant_id: caller.tenant_id },
      select: { id: true },
    });
    if (!owner) throw new NotFoundException('MFA method not found');
    await tx.user_mfa.delete({ where: { id: factor.id } });
    await endIdentityAssuranceInTransaction(tx, {
      userId: factor.user_id,
      tenantId: caller.tenant_id,
    });
    return { success: true as const };
  });
}

/**
 * FR-016 password reset or change: after the provider credential write has
 * succeeded, end every elevation and session of the identity. Runs in its own
 * transaction; the caller must not treat a notification as completion.
 */
export async function endAssuranceAfterPasswordChange(
  prisma: PrismaService,
  userId: string,
): Promise<void> {
  if (!userId) throw new ForbiddenException('User context required');
  await prisma.$transaction(async (tx: Tx) => {
    await endIdentityAssuranceInTransaction(tx, await principalOf(tx, userId));
  });
}

const fenceLogger = new Logger('CredentialChangeFence');

/**
 * FR-016 password change, fenced like recovery (RecoveryCeremony.complete):
 * the identity's elevations, sessions (bearer cutoff, device rows, BFF) and
 * trusted devices end in one transaction BEFORE the provider credential is
 * written, so a fence failure throws with the old password in place. The
 * fence runs again after the write (a session opened with the old password
 * meanwhile ends too), then every provider session of the identity ends.
 * Each fence also records the provider revoke as owed (FR-015), so a failed
 * or lost provider revoke is retried by the job drain. A failure is logged by
 * class only: the cutoff on the session's authentication time keeps refusing
 * every older session.
 */
export async function changePasswordBehindFence(
  prisma: PrismaService,
  userId: string,
  write: () => Promise<void>,
  keep: owedRevoke.KeptSession | null = null,
): Promise<void> {
  if (!userId) throw new ForbiddenException('User context required');
  const kept = keptSessionOf(keep);
  const fence = () =>
    prisma.$transaction(async (tx: Tx) => {
      const now = new Date();
      await endOtherAssuranceInTransaction(
        tx,
        await principalOf(tx, userId),
        now,
        kept,
      );
      await clearTrustedDevicesInTransaction(tx, userId);
      await owedRevoke.recordProviderRevokeOwed(tx, {
        authUserId: userId,
        cutoffMs: now.getTime(),
        keepSessionId: kept?.sessionToken ?? null,
      });
    });
  await fence();
  await write();
  await fence();
  await owedRevoke
    .endProviderSessionsAndSettle(prisma, userId, kept?.sessionToken ?? null)
    .catch(() => {
      fenceLogger.warn(
        'provider sessions not ended; the owed revoke is retried',
      );
    });
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Feature 05 decision 5 (`feature-05-auth-ceremonies.md:646`: "users end
 * other sessions by changing the password or recovery"): a change made by the
 * signed-in user keeps the session that made it. Only a well-formed provider
 * session id (and BFF session id) is kept; anything else keeps nothing, so
 * every session ends (fail closed). A change imposed on another identity
 * passes no `keep`.
 */
function keptSessionOf(
  keep: owedRevoke.KeptSession | null,
): owedRevoke.KeptSession | null {
  if (!keep || !UUID.test(keep.sessionToken)) return null;
  const bff = keep.bffSessionId;
  return {
    sessionToken: keep.sessionToken,
    bffSessionId: bff && UUID.test(bff) ? bff : null,
  };
}

/**
 * endIdentityAssuranceInTransaction for a password change that keeps the
 * caller's own session: elevations end, every other session (tracked rows,
 * the bearer cutoffs, BFF) ends, and the kept session survives exactly the
 * cutoffs written here (session-tracking.helper keptSessionToken).
 */
async function endOtherAssuranceInTransaction(
  tx: Tx,
  principal: AssurancePrincipal,
  now: Date,
  keep: owedRevoke.KeptSession | null,
): Promise<void> {
  await new SessionElevationStore(
    joinedTransaction(tx),
  ).endAssuranceOnFactorChange(
    { tenantId: principal.tenantId, userId: principal.userId },
    now.getTime(),
    keep,
  );
  await revokeAllUserSessions(tx, principal.userId, {
    now,
    transactionClient: true,
    keep,
    custodyActor: 'SERVER_POLICY',
  });
}
