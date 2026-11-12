-- Fixture (FR-015): a financial history table with no guard, and an academic
-- history table whose only BEFORE UPDATE trigger touches updated_at and never
-- raises (expected: HISTORY_NOT_APPEND_ONLY for both). A trigger covering only
-- UPDATE is not enough either: fixture_audit_events refuses UPDATE but not
-- DELETE (expected: HISTORY_NOT_APPEND_ONLY).
-- Restore path: additive; the down path drops the tables and functions.
CREATE OR REPLACE FUNCTION public.fixture_touch_updated_at()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;
CREATE OR REPLACE FUNCTION public.fixture_refuse()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'fixture.refuse';
END;
$$;

CREATE TABLE public.fixture_invoices (
  id               uuid PRIMARY KEY,
  tenant_id        uuid NOT NULL,
  organization_id  uuid NOT NULL,
  amount           numeric(18, 4) NOT NULL
);
CREATE INDEX idx_fixture_invoices_scope ON public.fixture_invoices (tenant_id, organization_id);
ALTER TABLE public.fixture_invoices ENABLE ROW LEVEL SECURITY;
CREATE POLICY fixture_invoices_deny_direct ON public.fixture_invoices
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

CREATE TABLE public.fixture_grade_entries (
  id               uuid PRIMARY KEY,
  tenant_id        uuid NOT NULL,
  organization_id  uuid NOT NULL,
  updated_at       timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_fixture_grade_entries_scope ON public.fixture_grade_entries (tenant_id, organization_id);
CREATE TRIGGER fixture_grade_entries_touch
  BEFORE UPDATE ON public.fixture_grade_entries
  FOR EACH ROW EXECUTE FUNCTION public.fixture_touch_updated_at();
CREATE TRIGGER fixture_grade_entries_no_delete
  AFTER DELETE ON public.fixture_grade_entries
  FOR EACH ROW EXECUTE FUNCTION public.fixture_refuse();
ALTER TABLE public.fixture_grade_entries ENABLE ROW LEVEL SECURITY;
CREATE POLICY fixture_grade_entries_deny_direct ON public.fixture_grade_entries
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

CREATE TABLE public.fixture_audit_events (
  id               uuid PRIMARY KEY,
  tenant_id        uuid NOT NULL,
  organization_id  uuid NOT NULL
);
CREATE INDEX idx_fixture_audit_events_scope ON public.fixture_audit_events (tenant_id, organization_id);
CREATE TRIGGER fixture_audit_events_no_update
  BEFORE UPDATE ON public.fixture_audit_events
  FOR EACH ROW EXECUTE FUNCTION public.fixture_refuse();
ALTER TABLE public.fixture_audit_events ENABLE ROW LEVEL SECURITY;
CREATE POLICY fixture_audit_events_deny_direct ON public.fixture_audit_events
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
