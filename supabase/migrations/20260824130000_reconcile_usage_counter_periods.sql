-- Reconcile usage_counters written with @db.Date-style UTC midnights into the
-- tenant-local month instants required by this TIMESTAMPTZ table. Historical
-- versions of BillingRateLimitService and BillingController used different
-- boundaries, so one logical month could have two physical rows. Merge those
-- rows before every writer uses the canonical instant key.

BEGIN;

LOCK TABLE public.usage_counters IN SHARE ROW EXCLUSIVE MODE;

CREATE TEMP TABLE usage_counter_period_reconciliation
ON COMMIT DROP
AS
WITH zoned AS (
  SELECT
    counter.*,
    COALESCE(valid_zone.name, 'UTC') AS timezone_name
  FROM public.usage_counters AS counter
  LEFT JOIN public.tenants AS tenant ON tenant.id = counter.tenant_id
  LEFT JOIN LATERAL (
    SELECT name
    FROM pg_timezone_names
    WHERE name = tenant.timezone
    LIMIT 1
  ) AS valid_zone ON true
), normalized AS (
  SELECT
    zoned.*,
    CASE
      WHEN (period_start AT TIME ZONE timezone_name) =
        date_trunc('month', period_start AT TIME ZONE timezone_name)
      THEN period_start
      ELSE (
        date_trunc(
          'month',
          (period_start AT TIME ZONE 'UTC')::date::timestamp
        )
        AT TIME ZONE timezone_name
      )
    END AS canonical_start
  FROM zoned
), grouped AS (
  SELECT
    normalized.*,
    first_value(id) OVER month_rows AS winner_id,
    sum(count_value) OVER month_rows AS exact_count_total,
    sum(current_value) OVER month_rows AS exact_current_total
  FROM normalized
  WINDOW month_rows AS (
    PARTITION BY tenant_id, counter_key, canonical_start
    ORDER BY (period_start = canonical_start) DESC,
             created_at ASC NULLS LAST,
             id ASC
    ROWS BETWEEN UNBOUNDED PRECEDING AND UNBOUNDED FOLLOWING
  )
)
SELECT
  id AS row_id,
  winner_id,
  canonical_start,
  (
    (
      (canonical_start AT TIME ZONE timezone_name) + interval '1 month'
    ) AT TIME ZONE timezone_name
  ) - interval '1 millisecond' AS canonical_end,
  exact_count_total,
  exact_current_total
FROM grouped;

DO $usage_counter_overflow_guard$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM usage_counter_period_reconciliation
    WHERE exact_count_total > 9223372036854775807::numeric
       OR exact_current_total > 9223372036854775807::numeric
  ) THEN
    RAISE EXCEPTION
      'usage counter reconciliation would overflow BIGINT; no rows changed';
  END IF;
END
$usage_counter_overflow_guard$;

DELETE FROM public.usage_counters AS counter
USING usage_counter_period_reconciliation AS reconciliation
WHERE counter.id = reconciliation.row_id
  AND reconciliation.row_id <> reconciliation.winner_id;

UPDATE public.usage_counters AS counter
SET
  count_value = reconciliation.exact_count_total::bigint,
  current_value = reconciliation.exact_current_total::bigint,
  period_start = reconciliation.canonical_start,
  period_end = reconciliation.canonical_end,
  updated_at = CURRENT_TIMESTAMP
FROM usage_counter_period_reconciliation AS reconciliation
WHERE counter.id = reconciliation.winner_id
  AND reconciliation.row_id = reconciliation.winner_id;

COMMIT;
