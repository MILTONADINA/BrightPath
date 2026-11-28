-- Fixture (panel finding 9): the shape of transition_records before
-- 20261118190000_close_browser_grants_transition_records_users. A later file
-- drops every policy, revokes every client privilege and adds one deny-all
-- policy: the end state is MORE closed (expected: no finding).
-- Restore path: additive; the down path drops the table.
CREATE TABLE public.fixture_sealed (
  id               uuid PRIMARY KEY,
  tenant_id        uuid NOT NULL,
  organization_id  uuid NOT NULL
);
CREATE INDEX idx_fixture_sealed_scope ON public.fixture_sealed (tenant_id, organization_id);
ALTER TABLE public.fixture_sealed ENABLE ROW LEVEL SECURITY;
GRANT SELECT ON TABLE public.fixture_sealed TO authenticated;
CREATE POLICY fixture_sealed_tenant_scope ON public.fixture_sealed
  AS RESTRICTIVE FOR SELECT TO authenticated
  USING (tenant_id = (SELECT public.get_user_tenant_id()));
CREATE POLICY fixture_sealed_school_select ON public.fixture_sealed
  FOR SELECT TO authenticated USING (organization_id IS NOT NULL);
CREATE POLICY fixture_sealed_deny_direct_insert ON public.fixture_sealed
  FOR INSERT TO anon, authenticated WITH CHECK (false);
CREATE POLICY fixture_sealed_deny_direct_update ON public.fixture_sealed
  FOR UPDATE TO anon, authenticated USING (false) WITH CHECK (false);
CREATE POLICY fixture_sealed_deny_direct_delete ON public.fixture_sealed
  FOR DELETE TO anon, authenticated USING (false);
