-- Fixture (FR-015, CTO decision gate [73] verifier part 5): TRUNCATE fires no row
-- trigger, so an append-only history table also needs an enabled, raising
-- BEFORE TRUNCATE statement trigger. fixture_ledger_entries has none;
-- fixture_payment_receipts has one that is disabled; fixture_mark_entries has one
-- that fires only under session_replication_role = replica; fixture_score_entries
-- has one whose function does not raise. fixture_result_entries is fully guarded.
-- Expected: HISTORY_NOT_APPEND_ONLY for the first four only.
-- Restore path: additive; the down path drops the tables and the functions.
CREATE FUNCTION public.fixture_refuse() RETURNS trigger LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  RAISE EXCEPTION 'append only';
END $$;
CREATE FUNCTION public.fixture_truncate_noop() RETURNS trigger LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  RETURN NULL;
END $$;

CREATE TABLE public.fixture_ledger_entries (id uuid PRIMARY KEY, tenant_id uuid NOT NULL);
CREATE INDEX fixture_ledger_entries_scope ON public.fixture_ledger_entries (tenant_id);
ALTER TABLE public.fixture_ledger_entries ENABLE ROW LEVEL SECURITY;
CREATE POLICY fixture_ledger_entries_deny ON public.fixture_ledger_entries FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
CREATE TRIGGER fixture_ledger_entries_append_only BEFORE UPDATE OR DELETE ON public.fixture_ledger_entries
  FOR EACH ROW EXECUTE FUNCTION public.fixture_refuse();

CREATE TABLE public.fixture_payment_receipts (id uuid PRIMARY KEY, tenant_id uuid NOT NULL);
CREATE INDEX fixture_payment_receipts_scope ON public.fixture_payment_receipts (tenant_id);
ALTER TABLE public.fixture_payment_receipts ENABLE ROW LEVEL SECURITY;
CREATE POLICY fixture_payment_receipts_deny ON public.fixture_payment_receipts FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
CREATE TRIGGER fixture_payment_receipts_append_only BEFORE UPDATE OR DELETE ON public.fixture_payment_receipts
  FOR EACH ROW EXECUTE FUNCTION public.fixture_refuse();
CREATE TRIGGER fixture_payment_receipts_no_truncate BEFORE TRUNCATE ON public.fixture_payment_receipts
  FOR EACH STATEMENT EXECUTE FUNCTION public.fixture_refuse();
ALTER TABLE public.fixture_payment_receipts DISABLE TRIGGER fixture_payment_receipts_no_truncate;

CREATE TABLE public.fixture_mark_entries (id uuid PRIMARY KEY, tenant_id uuid NOT NULL);
CREATE INDEX fixture_mark_entries_scope ON public.fixture_mark_entries (tenant_id);
ALTER TABLE public.fixture_mark_entries ENABLE ROW LEVEL SECURITY;
CREATE POLICY fixture_mark_entries_deny ON public.fixture_mark_entries FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
CREATE TRIGGER fixture_mark_entries_append_only BEFORE UPDATE OR DELETE ON public.fixture_mark_entries
  FOR EACH ROW EXECUTE FUNCTION public.fixture_refuse();
CREATE TRIGGER fixture_mark_entries_no_truncate BEFORE TRUNCATE ON public.fixture_mark_entries
  FOR EACH STATEMENT EXECUTE FUNCTION public.fixture_refuse();
ALTER TABLE public.fixture_mark_entries ENABLE REPLICA TRIGGER fixture_mark_entries_no_truncate;

CREATE TABLE public.fixture_score_entries (id uuid PRIMARY KEY, tenant_id uuid NOT NULL);
CREATE INDEX fixture_score_entries_scope ON public.fixture_score_entries (tenant_id);
ALTER TABLE public.fixture_score_entries ENABLE ROW LEVEL SECURITY;
CREATE POLICY fixture_score_entries_deny ON public.fixture_score_entries FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
CREATE TRIGGER fixture_score_entries_append_only BEFORE UPDATE OR DELETE ON public.fixture_score_entries
  FOR EACH ROW EXECUTE FUNCTION public.fixture_refuse();
CREATE TRIGGER fixture_score_entries_no_truncate BEFORE TRUNCATE ON public.fixture_score_entries
  FOR EACH STATEMENT EXECUTE FUNCTION public.fixture_truncate_noop();

CREATE TABLE public.fixture_result_entries (id uuid PRIMARY KEY, tenant_id uuid NOT NULL);
CREATE INDEX fixture_result_entries_scope ON public.fixture_result_entries (tenant_id);
ALTER TABLE public.fixture_result_entries ENABLE ROW LEVEL SECURITY;
CREATE POLICY fixture_result_entries_deny ON public.fixture_result_entries FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
CREATE TRIGGER fixture_result_entries_append_only BEFORE UPDATE OR DELETE ON public.fixture_result_entries
  FOR EACH ROW EXECUTE FUNCTION public.fixture_refuse();
CREATE TRIGGER fixture_result_entries_no_truncate BEFORE TRUNCATE ON public.fixture_result_entries
  FOR EACH STATEMENT EXECUTE FUNCTION public.fixture_refuse();
