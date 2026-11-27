-- Fixture: a complete table whose RLS a later migration disables, and whose
-- policy a later migration drops (expected: RLS_DISABLED, POLICY_MISSING, and
-- RLS_WEAKENED for the later file, whose end state leaves RLS off).
-- Restore path: additive; the down path drops the table.
CREATE TABLE public.fixture_disabled (
  id               uuid PRIMARY KEY,
  tenant_id        uuid NOT NULL,
  organization_id  uuid NOT NULL
);
CREATE INDEX idx_fixture_disabled_scope ON public.fixture_disabled (tenant_id, organization_id);
ALTER TABLE public.fixture_disabled ENABLE ROW LEVEL SECURITY;
CREATE POLICY fixture_disabled_deny_direct ON public.fixture_disabled
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
