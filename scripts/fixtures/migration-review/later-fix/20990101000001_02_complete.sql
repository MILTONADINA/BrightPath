-- Fixture: completes fixture_later.
-- Restore path: drops the index and policy; RLS stays enabled.
CREATE INDEX idx_fixture_later_scope ON public.fixture_later (tenant_id, organization_id);
ALTER TABLE ONLY public.fixture_later ENABLE ROW LEVEL SECURITY;
CREATE POLICY fixture_later_deny_direct ON public.fixture_later
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
