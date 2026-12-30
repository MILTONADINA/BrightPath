-- Fixture: closes the table to every client role (judged after the whole file).
-- Restore path: forward-only privilege change.
ALTER TABLE public.fixture_sealed ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.fixture_sealed FROM PUBLIC, anon, authenticated;
DROP POLICY IF EXISTS fixture_sealed_tenant_scope ON public.fixture_sealed;
DROP POLICY IF EXISTS fixture_sealed_school_select ON public.fixture_sealed;
DROP POLICY IF EXISTS fixture_sealed_deny_direct_insert ON public.fixture_sealed;
DROP POLICY IF EXISTS fixture_sealed_deny_direct_update ON public.fixture_sealed;
DROP POLICY IF EXISTS fixture_sealed_deny_direct_delete ON public.fixture_sealed;
CREATE POLICY fixture_sealed_deny_direct ON public.fixture_sealed
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
