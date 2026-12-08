import type { Prisma } from '@prisma/client';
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
 * (20261208170000_42_session_elevations_release_control_binding.sql).
 */
export interface ReleaseControlUse extends ReleaseControlBinding {
  /** The authenticated platform principal of the server-side web session. */
  readonly userId: string;
  /** The server-side web (BFF) session id; never a request field. */
  readonly sessionId: string;
}

export async function consumeReleaseControlElevation(
  tx: Pick<Prisma.TransactionClient, 'session_elevations'>,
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
  const { count } = await tx.session_elevations.updateMany({
    where: {
      tenant_id: null,
      user_id: use.userId,
      session_id: use.sessionId,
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
