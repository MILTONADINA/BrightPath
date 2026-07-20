-- R67: tenant_usage_snapshots must hold at most one row per (tenant_id,
-- snapshot_date).
--
-- The compute-usage-snapshot edge function previously bare-inserted a row on
-- every call, so a double-click / retry / polling script produced duplicate
-- same-day rows. billing-usage-history.service (findMany orderBy snapshot_date
-- desc, take:6, documented "one row per snapshot_date") and
-- organization-billing-read.listUsage both assume a single point per date, so
-- duplicates render short/duplicated usage history on the owner billing chart.
--
-- The edge function now writes idempotently (update-the-day's-row-else-insert);
-- this index makes that atomic and blocks any future duplicate at the DB level.

-- 1. Collapse existing duplicates, keeping the most-recently-created row per
--    (tenant_id, snapshot_date).
DELETE FROM public.tenant_usage_snapshots t
USING (
  SELECT id,
         ROW_NUMBER() OVER (
           PARTITION BY tenant_id, snapshot_date
           ORDER BY created_at DESC, id DESC
         ) AS rn
  FROM public.tenant_usage_snapshots
) d
WHERE t.id = d.id
  AND d.rn > 1;

-- 2. Enforce one snapshot per tenant per day going forward.
CREATE UNIQUE INDEX IF NOT EXISTS ux_tenant_usage_snapshots_tenant_day
  ON public.tenant_usage_snapshots (tenant_id, snapshot_date);
