-- Fixture (FR-015): history tables whose raising guard trigger exists in the
-- catalogue but does not run. fixture_grade_entries: DISABLE TRIGGER;
-- fixture_audit_events: ENABLE REPLICA TRIGGER (fires only under
-- session_replication_role = replica); fixture_invoices: DISABLE TRIGGER ALL.
-- fixture_payment_events is disabled and re-enabled, so it stays guarded.
-- Expected: HISTORY_NOT_APPEND_ONLY for the first three only.
-- Restore path: additive; the down path drops the tables and the function.
CREATE FUNCTION public.fixture_refuse() RETURNS trigger LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  RAISE EXCEPTION 'append only';
END $$;

CREATE TABLE public.fixture_grade_entries (id uuid PRIMARY KEY, tenant_id uuid NOT NULL);
CREATE INDEX fixture_grade_entries_scope ON public.fixture_grade_entries (tenant_id);
ALTER TABLE public.fixture_grade_entries ENABLE ROW LEVEL SECURITY;
CREATE POLICY fixture_grade_entries_deny ON public.fixture_grade_entries FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
CREATE TRIGGER fixture_grade_entries_append_only BEFORE UPDATE OR DELETE ON public.fixture_grade_entries
  FOR EACH ROW EXECUTE FUNCTION public.fixture_refuse();
CREATE TRIGGER fixture_grade_entries_no_truncate BEFORE TRUNCATE ON public.fixture_grade_entries
  FOR EACH STATEMENT EXECUTE FUNCTION public.fixture_refuse();

CREATE TABLE public.fixture_audit_events (id uuid PRIMARY KEY, tenant_id uuid NOT NULL);
CREATE INDEX fixture_audit_events_scope ON public.fixture_audit_events (tenant_id);
ALTER TABLE public.fixture_audit_events ENABLE ROW LEVEL SECURITY;
CREATE POLICY fixture_audit_events_deny ON public.fixture_audit_events FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
CREATE TRIGGER fixture_audit_events_append_only BEFORE UPDATE OR DELETE ON public.fixture_audit_events
  FOR EACH ROW EXECUTE FUNCTION public.fixture_refuse();
CREATE TRIGGER fixture_audit_events_no_truncate BEFORE TRUNCATE ON public.fixture_audit_events
  FOR EACH STATEMENT EXECUTE FUNCTION public.fixture_refuse();

CREATE TABLE public.fixture_invoices (id uuid PRIMARY KEY, tenant_id uuid NOT NULL);
CREATE INDEX fixture_invoices_scope ON public.fixture_invoices (tenant_id);
ALTER TABLE public.fixture_invoices ENABLE ROW LEVEL SECURITY;
CREATE POLICY fixture_invoices_deny ON public.fixture_invoices FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
CREATE TRIGGER fixture_invoices_append_only BEFORE UPDATE OR DELETE ON public.fixture_invoices
  FOR EACH ROW EXECUTE FUNCTION public.fixture_refuse();
CREATE TRIGGER fixture_invoices_no_truncate BEFORE TRUNCATE ON public.fixture_invoices
  FOR EACH STATEMENT EXECUTE FUNCTION public.fixture_refuse();

CREATE TABLE public.fixture_payment_events (id uuid PRIMARY KEY, tenant_id uuid NOT NULL);
CREATE INDEX fixture_payment_events_scope ON public.fixture_payment_events (tenant_id);
ALTER TABLE public.fixture_payment_events ENABLE ROW LEVEL SECURITY;
CREATE POLICY fixture_payment_events_deny ON public.fixture_payment_events FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
CREATE TRIGGER fixture_payment_events_append_only BEFORE UPDATE OR DELETE ON public.fixture_payment_events
  FOR EACH ROW EXECUTE FUNCTION public.fixture_refuse();
CREATE TRIGGER fixture_payment_events_no_truncate BEFORE TRUNCATE ON public.fixture_payment_events
  FOR EACH STATEMENT EXECUTE FUNCTION public.fixture_refuse();

ALTER TABLE public.fixture_grade_entries DISABLE TRIGGER fixture_grade_entries_append_only;
ALTER TABLE public.fixture_audit_events ENABLE REPLICA TRIGGER fixture_audit_events_append_only;
ALTER TABLE public.fixture_invoices DISABLE TRIGGER ALL;
ALTER TABLE public.fixture_payment_events DISABLE TRIGGER USER;
ALTER TABLE public.fixture_payment_events ENABLE ALWAYS TRIGGER fixture_payment_events_append_only;
ALTER TABLE public.fixture_payment_events ENABLE ALWAYS TRIGGER fixture_payment_events_no_truncate;
