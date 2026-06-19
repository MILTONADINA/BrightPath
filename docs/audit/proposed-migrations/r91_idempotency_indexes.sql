-- R91 idempotency — OWNER-GATED, PROPOSE-ONLY (do NOT place in
-- supabase/migrations/; a file there auto-applies on deploy). Makes the R91
-- application-level dedup guard race-proof (closes the read-then-insert TOCTOU
-- window). The partial-unique index mirrors the tenant-scoped natural key the
-- service now checks before create.
--
-- The UNIQUE block has a pre-flight query that MUST return 0 rows before the
-- CREATE (existing duplicates have to be merged first or the index build fails).

-- ── R91-04 billing/plan-upgrade-requests idempotency (MED) ─────────────────
-- Service key: { tenant_id, requested_template_id, current_plan_id } limited to
-- status='pending'. A double-submit / offline replay would otherwise file a 2nd
-- PENDING request for the same target plan that an owner could approve twice.
-- The create path now returns the existing pending row on a hit. Only PENDING
-- rows are constrained (a tenant may legitimately raise a fresh request after a
-- prior one is approved/rejected), so the index is PARTIAL on status='pending'.
-- requested_template_id / current_plan_id are nullable and the service treats a
-- missing value as NULL; COALESCE to a sentinel zero-UUID so two NULLs collide
-- (Postgres treats raw NULLs as distinct, which would defeat the dedup).
--   SELECT tenant_id,
--          COALESCE(requested_template_id, '00000000-0000-0000-0000-000000000000'),
--          COALESCE(current_plan_id,       '00000000-0000-0000-0000-000000000000'),
--          count(*)
--     FROM public.plan_upgrade_requests
--     WHERE status = 'pending'
--     GROUP BY 1,2,3 HAVING count(*) > 1;
CREATE UNIQUE INDEX IF NOT EXISTS plan_upgrade_requests_tenant_pending_uniq
  ON public.plan_upgrade_requests (
    tenant_id,
    COALESCE(requested_template_id, '00000000-0000-0000-0000-000000000000'),
    COALESCE(current_plan_id, '00000000-0000-0000-0000-000000000000')
  )
  WHERE status = 'pending';
