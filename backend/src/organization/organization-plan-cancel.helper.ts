import { ConflictException, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { TENANT_CANCELLABLE_STATUSES } from '../entitlements/subscription-cancel.helper';

/**
 * THE TWIN of the /entitlements/subscription/cancel hole.
 *
 * `POST /organization/plan/cancel` (OrganizationBillingController, guarded only
 * by tenant roles ADMIN/PRINCIPAL/OWNER) used to run an UNPREDICATED
 *
 *   UPDATE tenant_subscription SET status='cancelled', cancel_at_period_end=true
 *   WHERE tenant_id = $1
 *
 * `cancelled` is an access-GRANTING status while current_period_end is still in
 * the future — SubscriptionGuard's graceful-cancellation branch
 * (common/guards/subscription.guard.ts) and subscriptionGrantsAccess() both let
 * it through so a customer who cancels mid-period keeps the period they paid
 * for. A platform-imposed `suspended` deliberately LEAVES a still-future
 * current_period_end in place (platform-tenants.service.ts →
 * buildReactivationUpdateData resets the period only for status 'active'), so
 * running that unpredicated write over a suspended row LAUNDERS the platform's
 * denial into a grant. Identical primitive to the one fixed in
 * entitlements/subscription-cancel.helper.ts, reached by a different route.
 *
 * The paywall guard is currently the only thing standing between a suspended
 * tenant and this route, which makes it single-fault: the guard caches status
 * for 60s (the dunning suspend path does not invalidate it) and its tenant
 * resolver deliberately fails open to "no tenant → skip the check" when the JWT
 * cannot be verified. The check therefore belongs in the UPDATE itself, where
 * the check and the write are ONE atomic statement and no status change can
 * land between a read and a write.
 *
 * The allowlist is IMPORTED from the sibling rather than re-declared: both
 * routes cancel the same tenant-owned subscription, so the policy must not be
 * able to drift between them.
 *
 * @throws NotFoundException when the tenant has no subscription row at all
 *         (unchanged type and message — the legitimate 404 contract).
 * @throws ConflictException when a row exists in a status the tenant does not
 *         own (suspended / expired / cancelled) — resolved in billing.
 */
export async function cancelTenantPlanGuarded(
  prisma: Pick<PrismaService, 'tenant_subscription'>,
  tenantId: string,
) {
  const { count } = await prisma.tenant_subscription.updateMany({
    where: {
      tenant_id: tenantId,
      status: { in: [...TENANT_CANCELLABLE_STATUSES] },
    },
    data: {
      // status='cancelled' so the lifecycle cron's graceful-expiry branch
      // (status=CANCELLED + cancel_at_period_end + period_end<now) matches and
      // the tenant is NOT run through the past_due dunning/suspend ladder. The
      // SubscriptionGuard grants access until period_end (graceful window).
      status: 'cancelled',
      cancel_at_period_end: true,
      cancelled_at: new Date(),
      updated_at: new Date(),
    },
  });

  if (count > 0) {
    // Re-read so the route keeps returning the subscription row it always did.
    return prisma.tenant_subscription.findUnique({
      where: { tenant_id: tenantId },
    });
  }

  // Nothing was cancelled: tell the caller which of the two it was. This read
  // only shapes the error — the guarded UPDATE above already refused the write.
  const existing = await prisma.tenant_subscription.findUnique({
    where: { tenant_id: tenantId },
    select: { status: true },
  });
  if (!existing) {
    throw new NotFoundException('No active subscription for this tenant');
  }
  throw new ConflictException(
    `Subscription is ${existing.status} and cannot be cancelled here; contact billing.`,
  );
}
