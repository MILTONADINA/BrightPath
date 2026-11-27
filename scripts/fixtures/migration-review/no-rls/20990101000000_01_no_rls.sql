-- Fixture: a school table whose RLS is never enabled (expected: RLS_DISABLED).
-- Restore path: additive; the down path drops the table.
CREATE TABLE public.fixture_no_rls (
  id               uuid PRIMARY KEY,
  tenant_id        uuid NOT NULL,
  organization_id  uuid NOT NULL
);
CREATE INDEX idx_fixture_no_rls_scope ON public.fixture_no_rls (tenant_id, organization_id);
CREATE POLICY fixture_no_rls_deny_direct ON public.fixture_no_rls
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
