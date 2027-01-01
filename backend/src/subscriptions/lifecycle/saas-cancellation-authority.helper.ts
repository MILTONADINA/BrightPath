import { ForbiddenException } from '@nestjs/common';
import { loadSessionElevation } from '../../auth/mfa-session-proof.helper';
import { ErrorCode } from '../../common/errors/error-codes';
import { StepUpRefusal } from '../../common/errors/step-up-refusal.exception';
import type { ReplayView } from '../../common/interceptors/idempotency.interceptor';
import type { Tx } from './saas-lifecycle-store.helper';

const REFUSED = 'SAAS.PLAN.CANCELLATION_NOT_GRANTED';

/**
 * Who may cancel is decided by the database's `subscription_cancel_authority`,
 * the same predicate its insert trigger applies. Thrown before any write.
 */
export async function assertCancellationAuthority(
  db: Pick<Tx, '$queryRaw'>,
  tenantId: string,
  subscriptionId: string,
  actorUserId: string | null,
): Promise<void> {
  const [row] = await db.$queryRaw<{ allowed: boolean }[]>`
    SELECT public.subscription_cancel_authority(
      ${tenantId}::uuid, ${subscriptionId}::uuid, ${actorUserId}::uuid) AS allowed`;
  if (row?.allowed !== true) {
    throw Object.assign(new ForbiddenException(REFUSED), {
      provenNoEffect: true,
    });
  }
}

/** This provider session's second factor, as it stands in this transaction. */
async function assertSecondFactor(
  db: Pick<Tx, '$queryRaw'>,
  actorUserId: string,
  sessionId: string | null,
): Promise<void> {
  if (await loadSessionElevation(db, actorUserId, sessionId)) return;
  throw new StepUpRefusal(
    ErrorCode.SECURITY_STEP_UP_REQUIRED,
    'Confirm your second factor to cancel.',
  );
}

export interface CancellingSession {
  tenantId: string;
  subscriptionId: string;
  actorUserId: string;
  sessionId: string | null;
}

/**
 * Asked in the writing transaction: lock the subscription and the person's role
 * and profile rows, then read the authority and the second factor. An authority
 * that ends while the request waits refuses; one that would end after the lock
 * waits for this transaction.
 */
export async function lockAndAssertCancellation(
  tx: Pick<Tx, '$queryRaw'>,
  ask: CancellingSession,
): Promise<void> {
  await tx.$queryRaw`
    SELECT id FROM public.tenant_subscription
    WHERE tenant_id = ${ask.tenantId}::uuid AND id = ${ask.subscriptionId}::uuid
    FOR UPDATE`;
  await tx.$queryRaw`
    SELECT id FROM public.user_roles
    WHERE tenant_id = ${ask.tenantId}::uuid AND user_id = ${ask.actorUserId}::uuid
    FOR SHARE`;
  await tx.$queryRaw`
    SELECT id FROM public.profiles
    WHERE tenant_id = ${ask.tenantId}::uuid AND id = ${ask.actorUserId}::uuid
    FOR SHARE`;
  await assertCancellationAuthority(
    tx,
    ask.tenantId,
    ask.subscriptionId,
    ask.actorUserId,
  );
  await assertSecondFactor(tx, ask.actorUserId, ask.sessionId);
}

/**
 * A stored answer passes the same live read. The interceptor replays only to
 * the principal that made the request, so the record's actor is the caller.
 */
export const cancellationReplayView: ReplayView = async (
  prisma,
  tenantId,
  cached,
  request,
) => {
  const record = tenantId
    ? await prisma.subscription_cancellations.findFirst({
        where: { tenant_id: tenantId, id: (cached as { id: string }).id },
        select: { subscription_id: true, actor_user_id: true },
      })
    : null;
  if (!tenantId || !record) throw new ForbiddenException(REFUSED);
  await assertCancellationAuthority(
    prisma,
    tenantId,
    record.subscription_id,
    record.actor_user_id,
  );
  const user = (request as { user?: { sessionId?: string | null } }).user;
  await assertSecondFactor(
    prisma,
    record.actor_user_id as string,
    user?.sessionId ?? null,
  );
  return cached;
};
