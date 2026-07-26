import { Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

export async function incrementEntitlementUsage(
  prisma: PrismaService,
  logger: Logger,
  tenantId: string,
  counterKey: string,
  incrementBy: number,
): Promise<void> {
  const now = new Date();
  const periodStart = new Date(now.getFullYear(), now.getMonth(), 1);
  const periodEnd = new Date(
    now.getFullYear(),
    now.getMonth() + 1,
    0,
    23,
    59,
    59,
  );

  // R69-01: atomic upsert instead of a read-then-add-then-write. The previous
  // select-then-update computed count_value in JS from a just-read snapshot and
  // filtered the UPDATE only by id, so two concurrent increments for the same
  // (tenant, counter, period) both read N and both wrote N+inc — one increment
  // silently lost, under-counting metered usage. ON CONFLICT does the add in a
  // single statement, race-free (mirrors finance/billing-rate-limit, which
  // increments this same table atomically). Same column set the prior INSERT
  // used, so NOT-NULL constraints are still satisfied; the (tenant_id,
  // counter_key, period_start) unique key is the one billing-rate-limit relies
  // on. R78: usage_counters carries BOTH count_value and current_value, and the
  // two subsystems on this table had each written only ONE of them — this path
  // wrote count_value while every READER of entitlement usage (platform-stats'
  // over-quota report, GET /billing usage, billing-rate-limit) selects
  // current_value. Entitlement counters therefore reported 0 usage against
  // their limit forever, so a tenant could never be shown (or flagged) as over
  // quota. The two writers use DISJOINT counter_key namespaces (entity counts
  // here vs operation counts in billing-rate-limit), so keeping BOTH columns in
  // lock-step is safe (no double counting) and makes every reader agree without
  // a migration or a reader change.
  // Usage metering is best-effort: a counter write must never 500 the user's
  // actual operation (mirrors billing-rate-limit's swallow). Log + swallow.
  try {
    await prisma.$executeRaw`
      INSERT INTO usage_counters (tenant_id, counter_key, count_value, current_value, period_start, period_end)
      VALUES (${tenantId}, ${counterKey}, ${incrementBy}, ${incrementBy}, ${periodStart.toISOString()}, ${periodEnd.toISOString()})
      ON CONFLICT (tenant_id, counter_key, period_start)
      DO UPDATE SET count_value = usage_counters.count_value + ${incrementBy},
                    current_value = usage_counters.current_value + ${incrementBy}
    `;
  } catch (error) {
    logger.error(
      `incrementUsage failed for ${counterKey}`,
      (error as Error)?.message || error,
    );
  }
}
