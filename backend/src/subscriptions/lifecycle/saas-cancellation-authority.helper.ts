import { ForbiddenException } from '@nestjs/common';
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

/**
 * A stored answer passes the same live read. The interceptor replays only to
 * the principal that made the request, so the record's actor is the caller.
 */
export const cancellationReplayView: ReplayView = async (
  prisma,
  tenantId,
  cached,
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
  return cached;
};
