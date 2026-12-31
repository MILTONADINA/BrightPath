import type { Prisma } from '@prisma/client';
import {
  platformOperatorAuthorityRead,
  liveReleaseOwnerGrantRead,
} from '../role-grants/role-grant.resolver';
import {
  RELEASE_CONTROL_ELEVATION_PURPOSE,
  RELEASE_CONTROL_ELEVATION_WINDOW_MS,
  releaseControlBindingRefusal,
  type ReleaseControlBinding,
} from './session-elevation.policy';

/**
 * ADR-007 Amendment 4 ruling R1 (CTO-RELEASE-CONTROL-RUNTIME-002): a
 * PLATFORM_RELEASE_CONTROL elevation is single-use. The control operation
 * whose idempotency key and evidence digest equal the ones the operator
 * approved in the step-up consumes it, in the SAME transaction as the
 * operation's own writes: a rollback leaves it unconsumed, a commit (effect,
 * replay or refusal) leaves it consumed and revoked. Two requests racing for
 * one elevation: the conditional update lets exactly one of them consume it.
 *
 * A consumed elevation is also revoked, so every reader that honours only
 * unrevoked elevations (SessionElevationStore.decide) ignores it; the
 * database keeps the binding immutable and the consumption final
 * (20261209110200_42_session_elevations_release_control_binding.sql).
 */
export interface ReleaseControlUse extends ReleaseControlBinding {
  /** The authenticated platform principal of the server-side web session. */
  readonly userId: string;
  /** The server-side web (BFF) session id; never a request field. */
  readonly sessionId: string;
}

export async function consumeReleaseControlElevation(
  tx: Pick<
    Prisma.TransactionClient,
    | 'session_elevations'
    | 'bff_sessions'
    | 'access_grants'
    | 'access_grant_revocations'
    | 'platform_grant_revocations'
    | 'profiles'
    | 'mfa_factor_bindings'
  >,
  use: ReleaseControlUse,
  now: Date,
): Promise<boolean> {
  if (
    typeof use.userId !== 'string' ||
    use.userId === '' ||
    typeof use.sessionId !== 'string' ||
    use.sessionId === '' ||
    releaseControlBindingRefusal(RELEASE_CONTROL_ELEVATION_PURPOSE, use) !==
      null ||
    !Number.isFinite(now.getTime())
  )
    return false;
  // Resolution is not spend authority: re-read every live binding in the
  // caller's effect transaction, including callers outside the session source.
  const session = await tx.bff_sessions.findUnique({
    where: { id: use.sessionId, user_id: use.userId, tenant_id: null },
    select: {
      generation: true,
      state: true,
      principal_epoch: true,
      idle_expires_at: true,
      absolute_expires_at: true,
      principal: { select: { epoch: true } },
    },
  });
  if (
    !session ||
    session.state !== 'ACTIVE' ||
    !session.principal ||
    session.principal.epoch !== session.principal_epoch ||
    !(session.idle_expires_at > now) ||
    !(session.absolute_expires_at > now)
  )
    return false;
  const authority = { principalId: use.userId, now };
  const operator = await platformOperatorAuthorityRead(tx, authority);
  const owner = await liveReleaseOwnerGrantRead(tx, authority);
  if (
    !operator.complete ||
    operator.rows.length === 0 ||
    !owner.complete ||
    owner.rows.length === 0
  )
    return false;
  const factors = await tx.mfa_factor_bindings.findMany({
    where: { user_id: use.userId, status: 'ACTIVE' },
    select: { provider_factor_id: true, factor_version: true },
    orderBy: { activated_at: 'asc' },
    take: 2,
  });
  if (factors.length === 0) return false;
  const { count } = await tx.session_elevations.updateMany({
    where: {
      tenant_id: null,
      user_id: use.userId,
      session_id: use.sessionId,
      session_generation: session.generation,
      OR: factors.map((factor) => ({
        factor_id: factor.provider_factor_id,
        factor_version: factor.factor_version,
      })),
      purpose: RELEASE_CONTROL_ELEVATION_PURPOSE,
      bound_idempotency_key: use.idempotencyKey,
      bound_evidence_digest: use.evidenceDigest,
      revoked_at: null,
      consumed_at: null,
      granted_at: {
        lte: now,
        gt: new Date(now.getTime() - RELEASE_CONTROL_ELEVATION_WINDOW_MS),
      },
      expires_at: { gt: now },
    },
    data: { consumed_at: now, revoked_at: now },
  });
  return count === 1;
}
