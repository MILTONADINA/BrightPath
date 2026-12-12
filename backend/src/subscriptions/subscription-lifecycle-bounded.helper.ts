import type { PrismaService } from '../prisma/prisma.service';
import type { Logger } from '@nestjs/common';
import { activateDuePrincipalTransfers } from '../organization/principal-transfer-transition.helper';
import { reportClockOnlyPastDueRetired } from './lifecycle/saas-legacy-clock-retirement.helper';
import {
  processDunningForTenant,
  type DunningTenantDeps,
} from './dunning-tenant-processor';

export const SCHEDULED_SUBSCRIPTION_ITEMS = 1000;

/** Closed control-plane enumeration; every effect uses the stored tenant key. */
export async function runBoundedSubscriptionLifecycle(
  prisma: PrismaService,
  logger: Logger,
  dunning: DunningTenantDeps,
  now = new Date(),
): Promise<void> {
  await reportClockOnlyPastDueRetired(prisma, logger, now);
  const rows = await prisma.tenant_subscription.findMany({
    where: {
      OR: [
        { status: { in: ['trial', 'trialing'] }, trial_ends_at: { lt: now } },
        {
          status: 'cancelled',
          cancel_at_period_end: true,
          current_period_end: { lt: now },
        },
        { status: 'past_due' },
      ],
    },
    select: { tenant_id: true, status: true, current_period_end: true },
    orderBy: [{ updated_at: 'asc' }, { tenant_id: 'asc' }],
    take: SCHEDULED_SUBSCRIPTION_ITEMS,
  });
  for (const row of rows) {
    if (row.status === 'past_due') {
      try {
        await processDunningForTenant(dunning, row, now);
      } catch (error) {
        logger.error(
          `Scheduled dunning item failed: ${error instanceof Error ? error.name : 'unknown'}`,
        );
      }
      // Rotate even a disabled/failed reminder behind untouched work. This
      // durable cursor surrogate prevents a bounded first page starving tails.
      await prisma.tenant_subscription.updateMany({
        where: { tenant_id: row.tenant_id, status: row.status },
        data: { updated_at: now },
      });
      continue;
    }
    await prisma.$transaction(async (tx) => {
      const changed = await tx.tenant_subscription.updateMany({
        where: {
          tenant_id: row.tenant_id,
          status: row.status,
          ...(row.status === 'cancelled'
            ? { cancel_at_period_end: true, current_period_end: { lt: now } }
            : { trial_ends_at: { lt: now } }),
        },
        data: { status: 'expired', updated_at: now },
      });
      if (changed.count > 0)
        await tx.audit_logs.create({
          data: {
            tenant_id: row.tenant_id,
            user_id: null,
            action: 'subscription.expired',
            resource_type: 'tenant_subscription',
            changes: { from: row.status, to: 'expired' },
            status: 'success',
          },
        });
    });
  }
  // Existing helper has a separate literal LIMIT 100 and conditional item claims.
  await activateDuePrincipalTransfers(prisma);
}
