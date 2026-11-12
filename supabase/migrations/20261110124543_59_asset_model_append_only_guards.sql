-- FR-017 (BP-BLUEPRINT-0754-001, BP-BLUEPRINT-0755-001, feature 59): history
-- tables are append-only at the database layer so a backend defect cannot
-- rewrite history.
--
-- The earlier migrations already give asset_custody_events,
-- asset_custody_handovers, asset_ownership_transactions,
-- asset_ownership_requests and maintenance_completions a BEFORE UPDATE OR DELETE
-- trigger that raises, and revoke every privilege from anon and authenticated.
-- Two gaps remained relative to their siblings (stock_movements and
-- asset_class_policy_versions):
--   * a row-level trigger does not fire on TRUNCATE, so a TRUNCATE by the
--     backend role erased these rows with no error;
--   * service_role still held UPDATE, DELETE and TRUNCATE on them.
-- This migration closes both, using the same functions the tables already use.
--
-- Forward-only. No data is changed. Static per-table statements (no DO/EXECUTE
-- loops). RLS and the deny-direct policies are unchanged.
--
-- Reverse (manual, owner-run): DROP TRIGGER <table>_no_truncate ON <table>;
-- GRANT UPDATE, DELETE, TRUNCATE ON <table> TO service_role; for each table.

-- Custody history (FR-007, BP-BLUEPRINT-0753-001).
DROP TRIGGER IF EXISTS asset_custody_events_no_truncate ON public.asset_custody_events;
CREATE TRIGGER asset_custody_events_no_truncate
  BEFORE TRUNCATE ON public.asset_custody_events
  FOR EACH STATEMENT EXECUTE FUNCTION public.asset_custody_append_only();

DROP TRIGGER IF EXISTS asset_custody_handovers_no_truncate ON public.asset_custody_handovers;
CREATE TRIGGER asset_custody_handovers_no_truncate
  BEFORE TRUNCATE ON public.asset_custody_handovers
  FOR EACH STATEMENT EXECUTE FUNCTION public.asset_custody_append_only();

REVOKE UPDATE, DELETE, TRUNCATE ON public.asset_custody_events FROM service_role;
REVOKE UPDATE, DELETE, TRUNCATE ON public.asset_custody_handovers FROM service_role;

-- Legal ownership history (FR-008, BP-BLUEPRINT-0753-001).
DROP TRIGGER IF EXISTS asset_ownership_transactions_no_truncate ON public.asset_ownership_transactions;
CREATE TRIGGER asset_ownership_transactions_no_truncate
  BEFORE TRUNCATE ON public.asset_ownership_transactions
  FOR EACH STATEMENT EXECUTE FUNCTION public.asset_ownership_append_only();

DROP TRIGGER IF EXISTS asset_ownership_requests_no_truncate ON public.asset_ownership_requests;
CREATE TRIGGER asset_ownership_requests_no_truncate
  BEFORE TRUNCATE ON public.asset_ownership_requests
  FOR EACH STATEMENT EXECUTE FUNCTION public.asset_ownership_append_only();

REVOKE UPDATE, DELETE, TRUNCATE ON public.asset_ownership_transactions FROM service_role;
REVOKE UPDATE, DELETE, TRUNCATE ON public.asset_ownership_requests FROM service_role;

-- Maintenance acceptance history (FR-006, BP-BLUEPRINT-0752-001). The spec's
-- `maintenance_acceptances` is this table: each row carries the independent
-- acceptance (accepted_by <> performer_ref).
DROP TRIGGER IF EXISTS maintenance_completions_no_truncate ON public.maintenance_completions;
CREATE TRIGGER maintenance_completions_no_truncate
  BEFORE TRUNCATE ON public.maintenance_completions
  FOR EACH STATEMENT EXECUTE FUNCTION public.maintenance_completions_append_only();

REVOKE UPDATE, DELETE, TRUNCATE ON public.maintenance_completions FROM service_role;
