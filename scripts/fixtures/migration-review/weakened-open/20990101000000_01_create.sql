-- Fixture (panel finding 9): the same shape, but the later file drops the
-- restrictive tenant policy and leaves the permissive read and the client
-- SELECT grant in place (expected: RLS_WEAKENED for the later file).
-- Restore path: additive; the down path drops the table.
CREATE TABLE public.fixture_open (
  id               uuid PRIMARY KEY,
  tenant_id        uuid NOT NULL,
  organization_id  uuid NOT NULL
);
CREATE INDEX idx_fixture_open_scope ON public.fixture_open (tenant_id, organization_id);
ALTER TABLE public.fixture_open ENABLE ROW LEVEL SECURITY;
GRANT SELECT ON TABLE public.fixture_open TO authenticated;
CREATE POLICY fixture_open_tenant_scope ON public.fixture_open
  AS RESTRICTIVE FOR SELECT TO authenticated
  USING (tenant_id = (SELECT public.get_user_tenant_id()));
CREATE POLICY fixture_open_school_select ON public.fixture_open
  FOR SELECT TO authenticated USING (organization_id IS NOT NULL);
CREATE POLICY fixture_open_deny_direct_insert ON public.fixture_open
  FOR INSERT TO anon, authenticated WITH CHECK (false);
CREATE POLICY fixture_open_deny_direct_update ON public.fixture_open
  FOR UPDATE TO anon, authenticated USING (false) WITH CHECK (false);
CREATE POLICY fixture_open_deny_direct_delete ON public.fixture_open
  FOR DELETE TO anon, authenticated USING (false);
