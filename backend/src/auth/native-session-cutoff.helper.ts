import { UnauthorizedException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';

export interface NativeCutoffScope {
  userId: string;
  tenantId: string | null;
  providerSessionId: string;
}

export interface NativeCutoff {
  /** True only for the transition that ended a live session (INV-SEC-088). */
  first: boolean;
  /** The provider has not yet confirmed the revocation of this session. */
  providerPending: boolean;
}

/**
 * Durable session-scoped cutoff, inside the caller's transaction and under the
 * caller's advisory lock. It is idempotent on state, and it tells a first
 * ending from a replay: the row is read FOR UPDATE before it is updated, so
 * two logouts that both authenticated cannot both be "the" ending. The caller
 * appends the ending custody event only when `first` is true (INV-SEC-088:
 * re-ending an ended session writes no second row).
 */
export async function cutNativeSession(
  tx: Prisma.TransactionClient,
  scope: NativeCutoffScope,
  sessionId: string,
  denied: () => UnauthorizedException,
): Promise<NativeCutoff> {
  const before = await tx.$queryRaw<{ ended: boolean }[]>`
    SELECT (is_active IS NOT TRUE OR ended_at IS NOT NULL) AS ended
    FROM public.user_sessions
    WHERE id = ${sessionId}::uuid AND user_id = ${scope.userId}::uuid
      AND tenant_id IS NOT DISTINCT FROM ${scope.tenantId}::uuid
      AND session_token = ${scope.providerSessionId}
    FOR UPDATE`;
  if (before.length !== 1) throw denied();
  await tx.$executeRaw`
    UPDATE public.user_sessions SET is_active = false,
      ended_at = COALESCE(ended_at, clock_timestamp()), updated_at = clock_timestamp()
    WHERE id = ${sessionId}::uuid AND user_id = ${scope.userId}::uuid
      AND tenant_id IS NOT DISTINCT FROM ${scope.tenantId}::uuid
      AND session_token = ${scope.providerSessionId}`;
  const capability = await tx.$queryRaw<{ provider_pending: boolean }[]>`
    UPDATE public.native_session_revocations SET consumed_at = COALESCE(consumed_at, clock_timestamp())
    WHERE session_id = ${sessionId}::uuid AND user_id = ${scope.userId}::uuid
      AND tenant_id IS NOT DISTINCT FROM ${scope.tenantId}::uuid
      AND provider_session_id = ${scope.providerSessionId}
    RETURNING provider_pending`;
  return {
    first: !before[0].ended,
    // No capability row, or one the provider has not confirmed: still pending.
    providerPending: capability[0]?.provider_pending !== false,
  };
}
