import { Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

/** A tenant whose usage counter exceeds its plan entitlement. */
export interface QuotaBreach {
  tenant_id: string;
  tenant_name: string;
  counter_key: string;
  current_value: number;
  limit_value: number;
}

/** Raw row shape: usage_counters.current_value is BIGINT (see below). */
type QuotaBreachRow = Omit<QuotaBreach, 'current_value'> & {
  current_value: bigint | number;
};

/**
 * Tenants whose usage exceeds their plan entitlement limits.
 *
 * Extracted from PlatformStatsService (which had reached its 200-line cap) so
 * the platform revenue figures could gain a currency dimension in the same file.
 *
 * R113-18: this queried `quota_counters` — a relation that exists in NO
 * migration (`grep -rn quota_counters --include=*.sql .` is empty across the
 * baseline, applied-ddl.sql and supabase/migrations). A to_regclass probe in
 * front of it meant the query never even ran: the helper short-circuited to []
 * on every single call, forever. That empty array is not rendered as
 * "unmonitored" — PlatformObservabilityPanels.tsx prints `quotaBreaches.length`
 * in bold under "Tenants currently over limits", so the platform dashboard
 * asserted a hard 0 while real over-quota tenants sat in the live counter table.
 *
 * The live table is `usage_counters` (created by migration 20260709120000, in
 * applied-ddl.sql:14908) and it has three real producers: entitlements
 * (entitlements-quota-usage.helper.ts), billing (billing-rate-limit.service.ts)
 * and the AI edge functions' increment_usage_counter RPC. Counters are per
 * billing period, so the breach query is scoped to the CURRENT period —
 * otherwise a tenant that blew its limit last month would be reported as
 * currently over.
 *
 * Entitlements are reached via the real tier source: plan_catalog carries no
 * `tier`: its `name` stores the tier, so we bridge tenant_subscription ->
 * plan_catalog.name = plan_definitions.tier -> plan_entitlements.plan_tier.
 *
 * The entitlement in force is picked by the rule of the database view
 * current_plan_entitlements: the highest version already effective.
 *
 * A query failure PROPAGATES. Returning [] on error is the same lie as the
 * phantom-table [] was: the tile renders its `QueryUnavailable` branch on a
 * rejected query, and "we could not check" must never be shown as "0 breaches".
 */
export async function fetchQuotaBreaches(
  prisma: PrismaService,
  logger: Logger,
): Promise<QuotaBreach[]> {
  try {
    const rows = await prisma.$queryRaw<QuotaBreachRow[]>`
        SELECT
          qc.tenant_id, t.name as tenant_name,
          qc.counter_key, qc.current_value,
          pe.limit_value
        FROM usage_counters qc
        JOIN tenants t ON qc.tenant_id = t.id
        JOIN tenant_subscription ts ON ts.tenant_id = qc.tenant_id
        JOIN plan_catalog pc ON ts.plan_id = pc.id
        JOIN plan_definitions pd ON pd.tier = pc.name
        JOIN (
          SELECT DISTINCT ON (e.plan_tier, e.feature_key)
            e.plan_tier, e.feature_key, e.limit_value
          FROM plan_entitlements e
          WHERE e.draft_id IS NULL OR e.effective_at <= NOW()
          ORDER BY e.plan_tier, e.feature_key, e.version DESC NULLS LAST
        ) pe ON pe.plan_tier = pd.tier AND pe.feature_key = qc.counter_key
        WHERE qc.current_value > pe.limit_value
          AND pe.limit_value > 0
          AND qc.period_start <= NOW()
          AND (qc.period_end IS NULL OR qc.period_end > NOW())
        ORDER BY qc.current_value DESC
        LIMIT 50
      `;
    // usage_counters.current_value is BIGINT, and Prisma hands back a JS BigInt
    // for a raw BIGINT column. JSON.stringify THROWS on a BigInt, so returning
    // the row untouched would 500 the endpoint the moment a breach exists —
    // i.e. only ever in production, never in a test with a number fixture.
    return rows.map((row) => ({
      ...row,
      current_value: Number(row.current_value),
    }));
  } catch (error) {
    logger.error('getQuotaBreaches failed', (error as Error)?.message || error);
    throw error;
  }
}
