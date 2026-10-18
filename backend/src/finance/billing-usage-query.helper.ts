import { PrismaService } from '../prisma/prisma.service';
import { tenantLocalMonthInstantBounds } from '../common/tenant-timezone.util';
import { usageCounterNumber } from './usage-counter-value.helper';

export async function readCurrentBillingUsage(
  prisma: PrismaService,
  tenantId: string,
  featureKey: string,
): Promise<number> {
  const { periodStart } = await tenantLocalMonthInstantBounds(prisma, tenantId);
  const result = await prisma.$queryRaw<Array<{ current_value: bigint }>>`
    SELECT current_value FROM usage_counters
    WHERE tenant_id = ${tenantId}
      AND counter_key = ${featureKey}
      AND period_start = ${periodStart}
    LIMIT 1
  `;
  return usageCounterNumber(result?.[0]?.current_value ?? 0n);
}

export async function readBillingUsageSummary(
  prisma: PrismaService,
  tenantId: string,
): Promise<Array<{ counter_key: string; current_value: number }>> {
  const { periodStart } = await tenantLocalMonthInstantBounds(prisma, tenantId);
  const rows = await prisma.$queryRaw<
    Array<{ counter_key: string; current_value: bigint }>
  >`
    SELECT counter_key, current_value FROM usage_counters
    WHERE tenant_id = ${tenantId}
      AND period_start = ${periodStart}
  `;
  return rows.map((row) => ({
    counter_key: row.counter_key,
    current_value: usageCounterNumber(row.current_value),
  }));
}
