import { ConflictException, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

/**
 * Statuses a TENANT admin/owner may cancel FROM.
 *
 * `cancelled` is an access-GRANTING status while current_period_end is still in
 * the future — SubscriptionGuard (common/guards/subscription.guard.ts) and
 * subscriptionGrantsAccess() both let it through so a customer who cancels
 * mid-period keeps what they paid for. That makes an unpredicated
 * `UPDATE ... SET status='cancelled' WHERE tenant_id = $1` a privilege
 * ESCALATION: a platform administrator can suspend a tenant (POST
 * /platform/tenants/:id/subscription with status 'suspended', which leaves a
 * still-future current_period_end untouched — see subscription-period.util.ts,
 * where the period is only reset for status 'active'), and the suspended
 * tenant's own admin could then POST /entitlements/subscription/cancel — a
 * @SkipSubscription route reachable while suspended — and rewrite the platform
 * suspension into `cancelled`, restoring guarded access until period end.
 *
 * So the transition is predicated on the statuses the tenant genuinely owns:
 *  - active / trial / trialing — the normal "I want to stop paying" path.
 *  - past_due — a delinquent tenant may still cancel; that can only ever LOSE
 *    access (the period has ended, so `cancelled` grants nothing and the
 *    lifecycle cron expires the row), never gain it.
 * suspended / expired / cancelled are platform- or cron-owned outcomes and are
 * refused here; they are resolved in billing.
 */
export const TENANT_CANCELLABLE_STATUSES = [
  'active',
  'trial',
  'trialing',
  'past_due',
] as const;

/**
 * Cancel a tenant's own subscription at period end.
 *
 * The status predicate lives in the UPDATE itself, so the check and the write
 * are one atomic statement — a status change landing between a read and a write
 * cannot be overwritten.
 *
 * @throws NotFoundException when the tenant has no subscription row at all
 *         (unchanged message/type).
 * @throws ConflictException when a row exists in a status the tenant may not
 *         cancel from.
 */
export async function cancelTenantSubscription(
  prisma: Pick<PrismaService, 'tenant_subscription'>,
  tenantId: string,
): Promise<void> {
  const { count } = await prisma.tenant_subscription.updateMany({
    where: {
      tenant_id: tenantId,
      status: { in: [...TENANT_CANCELLABLE_STATUSES] },
    },
    data: {
      // status='cancelled' so the lifecycle cron gracefully expires this at
      // period_end instead of the dunning ladder suspending it; the guard
      // keeps access until period_end.
      status: 'cancelled',
      cancel_at_period_end: true,
      cancelled_at: new Date(),
      updated_at: new Date(),
    },
  });
  if (count > 0) return;

  // Nothing was cancelled: distinguish "no subscription" from "not yours to
  // cancel" for the caller. This read only shapes the error — the guarded
  // UPDATE above has already refused the write.
  const existing = await prisma.tenant_subscription.findUnique({
    where: { tenant_id: tenantId },
    select: { status: true },
  });
  if (!existing) {
    throw new NotFoundException('No active subscription to cancel');
  }
  throw new ConflictException(
    `Subscription is ${existing.status} and cannot be cancelled here; contact billing.`,
  );
}
