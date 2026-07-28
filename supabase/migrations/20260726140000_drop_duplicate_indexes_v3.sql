-- Drop two exactly-duplicated indexes flagged WARN by the Supabase performance
-- advisor. A duplicate index costs write amplification on every INSERT/UPDATE and
-- storage, and buys nothing — the planner can only use one.
--
-- Provenance (verified via pg_get_indexdef; both pairs are byte-identical, neither
-- is UNIQUE, and neither backs a constraint, so dropping one of each cannot remove
-- a constraint):
--
--   boarding_houses (tenant_id)
--     KEEP  idx_boarding_houses_tenant_id  — 20260117000007_add_fk_indexes.sql (original)
--     DROP  idx_boarding_houses_tenant     — 20260612030000_warden_dashboard.sql
--                                            re-created the same index under a new name
--
--   store_transactions (created_at DESC)
--     KEEP  idx_store_transactions_date    — 20260117000000_baseline.sql (original)
--     DROP  idx_store_transactions_created — 20260612020000_stores_dashboard.sql
--                                            re-created the same index under a new name
--
-- The ORIGINAL name is kept in each pair so the surviving index matches the
-- migration that first established it. The two later migrations used
-- CREATE INDEX IF NOT EXISTS, which is why the redundancy was silent: the second
-- statement did not error, it just added a second index on the same expression.
--
-- Safe to re-run: IF EXISTS.

DROP INDEX IF EXISTS public.idx_boarding_houses_tenant;
DROP INDEX IF EXISTS public.idx_store_transactions_created;
