-- Fixture: a FOR ALL and a FOR INSERT write policy without WITH CHECK
-- (expected: WITH_CHECK_MISSING).
-- Restore path: additive; the down path drops the table.
CREATE TABLE public.fixture_no_with_check (
  id               uuid PRIMARY KEY,
  tenant_id        uuid NOT NULL,
  organization_id  uuid NOT NULL
);
CREATE INDEX idx_fixture_no_with_check_scope ON public.fixture_no_with_check (tenant_id, organization_id);
ALTER TABLE public.fixture_no_with_check ENABLE ROW LEVEL SECURITY;
CREATE POLICY fixture_no_with_check_all ON public.fixture_no_with_check
  FOR ALL TO authenticated USING (false);
CREATE POLICY fixture_no_with_check_select ON public.fixture_no_with_check
  FOR SELECT TO authenticated USING (false);
