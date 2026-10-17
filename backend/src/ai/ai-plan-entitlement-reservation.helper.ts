import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

type RawQueryExecutor = Pick<PrismaService, '$queryRaw'>;

export interface AiPlanReservation {
  entitled: boolean;
  limit: number | null;
  reserved: boolean;
}

/**
 * Atomically prove the active plan grant and reserve one unit of its cap.
 *
 * `plan_catalog.features` is the authoritative plan contract. A boolean true
 * grants unlimited use; a positive numeric value grants and caps use for the
 * tenant-local billing month. The guarded ON CONFLICT update serializes callers
 * at the cap, so two concurrent paid calls cannot both consume the final unit.
 */
export async function reserveAiPlanUnit(
  prisma: RawQueryExecutor,
  tenantId: string,
  featureKey: string,
  periodStart: Date,
  periodEnd: Date,
): Promise<AiPlanReservation> {
  const rows = await prisma.$queryRaw<
    Array<{ entitled: boolean; limit_value: number | null; reserved: boolean }>
  >(Prisma.sql`
    WITH source AS (
      SELECT pc.features -> ${featureKey}::text AS raw_value
        FROM tenant_subscription ts
        JOIN plan_catalog pc ON pc.id = ts.plan_id
       WHERE ts.tenant_id = ${tenantId}::uuid
         AND COALESCE(pc.is_active, true) = true
         AND (
           ts.status IN ('active', 'trial', 'trialing')
           OR (
             ts.status = 'past_due'
             AND ts.current_period_end IS NOT NULL
             AND now() <= ts.current_period_end + interval '14 days'
           )
           OR (
             ts.status = 'cancelled'
             AND ts.current_period_end IS NOT NULL
             AND ts.current_period_end > now()
           )
         )
       LIMIT 1
    ), parsed AS (
      SELECT
        CASE
          WHEN raw_value IS NULL THEN false
          WHEN jsonb_typeof(raw_value) = 'number'
            THEN (raw_value #>> '{}')::numeric > 0
          WHEN jsonb_typeof(raw_value) = 'boolean'
            THEN (raw_value #>> '{}')::boolean
          WHEN jsonb_typeof(raw_value) = 'string'
            THEN lower(trim(raw_value #>> '{}')) NOT IN
              ('', 'false', 'no', 'off', 'null')
          ELSE true
        END AS entitled,
        CASE
          WHEN jsonb_typeof(raw_value) = 'number'
            THEN floor((raw_value #>> '{}')::numeric)::int
          WHEN jsonb_typeof(raw_value) = 'string'
            AND trim(raw_value #>> '{}') ~ '^[0-9]+$'
            THEN (trim(raw_value #>> '{}'))::int
          ELSE NULL
        END AS limit_value
      FROM source
    ), reservation AS (
      INSERT INTO usage_counters (
        tenant_id,
        counter_key,
        count_value,
        current_value,
        period_start,
        period_end,
        created_at,
        updated_at
      )
      SELECT
        ${tenantId}::uuid,
        ${featureKey}::text,
        1,
        1,
        ${periodStart.toISOString()}::timestamptz,
        ${periodEnd.toISOString()}::timestamptz,
        now(),
        now()
      FROM parsed
      WHERE entitled = true
        AND (limit_value IS NULL OR limit_value >= 1)
      ON CONFLICT (tenant_id, counter_key, period_start)
      DO UPDATE SET
        count_value = usage_counters.count_value + 1,
        current_value = usage_counters.current_value + 1,
        period_end = EXCLUDED.period_end,
        updated_at = now()
      WHERE (SELECT limit_value FROM parsed) IS NULL
         OR usage_counters.current_value + 1 <=
            (SELECT limit_value FROM parsed)
      RETURNING true
    )
    SELECT
      COALESCE((SELECT entitled FROM parsed), false) AS entitled,
      (SELECT limit_value FROM parsed) AS limit_value,
      EXISTS(SELECT 1 FROM reservation) AS reserved
  `);
  const row = rows[0];
  return {
    entitled: row?.entitled === true,
    limit: row?.limit_value ?? null,
    reserved: row?.reserved === true,
  };
}
