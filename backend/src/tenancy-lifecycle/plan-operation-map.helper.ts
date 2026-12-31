import { Prisma } from '@prisma/client';
import type { PrismaService } from '../prisma/prisma.service';

export const PLAN_EXCLUDES_MESSAGE =
  "Your school's plan does not include this feature.";

/**
 * INV-AUTHZ-594: whether the published operation map stops `operationId` for
 * this school. The map in force is the highest approved version. A billing
 * period that began before the publication is stopped only when the map in
 * force at its start stops it too; a period whose end has passed counts as the
 * next one. A school with no resolvable plan holds no feature, and one with no
 * recorded period is stopped at once. A failed read propagates.
 */
export async function planExcludesOperation(
  db: Pick<PrismaService, '$queryRaw'>,
  tenantId: string,
  operationId: string,
  at: Date,
): Promise<boolean> {
  const [row] = await db.$queryRaw<{ excluded: boolean }[]>(Prisma.sql`
    WITH school AS (
      SELECT pd.tier,
        CASE WHEN ts.current_period_end <= ${at} THEN ts.current_period_end
             ELSE ts.current_period_start END AS period_start
      FROM public.tenant_subscription ts
      LEFT JOIN public.plan_catalog pc ON pc.id = ts.plan_id
      LEFT JOIN public.plan_definitions pd ON pd.name = pc.name
      WHERE ts.tenant_id = ${tenantId}::uuid
    ), held AS (
      SELECT DISTINCT ON (e.plan_tier, e.feature_key) e.feature_key, e.is_enabled
      FROM public.plan_entitlements e
      WHERE e.plan_tier IN (SELECT tier FROM school)
        AND (e.draft_id IS NULL OR e.effective_at <= ${at})
      ORDER BY e.plan_tier, e.feature_key, e.version DESC NULLS LAST
    ), versions AS (
      SELECT max(map_version) AS version FROM public.entitlement_operation_maps
        WHERE state = 'approved'
      UNION ALL
      SELECT CASE WHEN (SELECT max(period_start) FROM school) IS NULL
          THEN max(map_version)
          ELSE max(map_version) FILTER (
            WHERE approved_at < (SELECT max(period_start) FROM school)) END
        FROM public.entitlement_operation_maps WHERE state = 'approved'
    )
    SELECT bool_and(
        EXISTS (SELECT FROM public.entitlement_operation_maps m
          WHERE m.map_version = v.version AND m.operation_id = ${operationId})
        AND NOT EXISTS (SELECT FROM public.entitlement_operation_maps m
          JOIN held h ON h.feature_key = m.entitlement_key AND h.is_enabled
          WHERE m.map_version = v.version AND m.operation_id = ${operationId})
      ) AS excluded
    FROM versions v`);
  return row?.excluded === true;
}
