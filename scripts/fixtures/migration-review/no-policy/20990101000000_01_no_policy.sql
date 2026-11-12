-- Fixture: RLS enabled but no policy at all (expected: POLICY_MISSING).
-- Restore path: additive; the down path drops the table.
CREATE TABLE public.fixture_no_policy (
  id               uuid PRIMARY KEY,
  tenant_id        uuid NOT NULL,
  organization_id  uuid NOT NULL
);
CREATE INDEX idx_fixture_no_policy_scope ON public.fixture_no_policy (tenant_id, organization_id);
ALTER TABLE public.fixture_no_policy ENABLE ROW LEVEL SECURITY;
