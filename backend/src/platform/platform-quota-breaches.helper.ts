import { Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

/** A tenant whose usage counter exceeds its plan entitlement. */
export interface QuotaBreach {
  tenant_id: string;
  tenant_name: string;
  counter_key: string;
  current_value: number;
  limit_value: number;
}

/**
 * Tenants whose usage exceeds their plan entitlement limits.
 *
 * Extracted verbatim from PlatformStatsService (which had reached its 200-line
 * cap) so the platform revenue figures could gain a currency dimension in the
 * same file. Behaviour is unchanged.
 *
 * Depends on a `quota_counters` usage-tracking table that is not yet
 * provisioned in this deployment (no migration, no producers). Rather than
 * fire a query guaranteed to fail — logging an error on every dashboard load
 * while masquerading as an empty result — we probe for the relation first
 * and degrade cleanly to [] when it is absent, mirroring the fallback style
 * of the sibling stat methods (approxCount).
 *
 * Entitlements are reached via the real tier source: plan_catalog carries no
 * `tier`, so we bridge tenant_subscription -> plan_catalog (by name) ->
 * plan_definitions.tier -> plan_entitlements.plan_tier.
 */
export async function fetchQuotaBreaches(
  prisma: PrismaService,
  logger: Logger,
): Promise<QuotaBreach[]> {
  try {
    const probe = await prisma.$queryRaw<Array<{ regclass: string | null }>>(
      Prisma.sql`SELECT to_regclass('public.quota_counters')::text AS regclass`,
    );
    if (!probe[0]?.regclass) return [];

    const breaches = await prisma.$queryRaw<QuotaBreach[]>`
        SELECT
          qc.tenant_id, t.name as tenant_name,
          qc.counter_key, qc.current_value,
          pe.limit_value
        FROM quota_counters qc
        JOIN tenants t ON qc.tenant_id = t.id
        JOIN tenant_subscription ts ON ts.tenant_id = qc.tenant_id
        JOIN plan_catalog pc ON ts.plan_id = pc.id
        JOIN plan_definitions pd ON pd.name = pc.name
        JOIN plan_entitlements pe ON pe.plan_tier = pd.tier AND pe.feature_key = qc.counter_key
        WHERE qc.current_value > pe.limit_value AND pe.limit_value > 0
        ORDER BY qc.current_value DESC
        LIMIT 50
      `;
    return breaches;
  } catch (error) {
    logger.error('getQuotaBreaches failed', (error as Error)?.message || error);
    return [];
  }
}
