-- Fixture: a tenant table whose tenant_id a later migration renames away
-- (expected: SCOPE_INVALID on the renamed table), and one whose tenant_id a
-- later migration drops (expected: SCOPE_INVALID on the dropped one).
-- Restore path: additive; the down path drops the tables.
CREATE TABLE public.fixture_renamed_away (
  id         uuid PRIMARY KEY,
  tenant_id  uuid NOT NULL
);
CREATE INDEX idx_fixture_renamed_away_tenant ON public.fixture_renamed_away (tenant_id);
ALTER TABLE public.fixture_renamed_away ENABLE ROW LEVEL SECURITY;
CREATE POLICY fixture_renamed_away_deny_direct ON public.fixture_renamed_away
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

CREATE TABLE public.fixture_dropped_scope (
  id         uuid PRIMARY KEY,
  tenant_id  uuid NOT NULL
);
CREATE INDEX idx_fixture_dropped_scope_tenant ON public.fixture_dropped_scope (tenant_id);
ALTER TABLE public.fixture_dropped_scope ENABLE ROW LEVEL SECURITY;
CREATE POLICY fixture_dropped_scope_deny_direct ON public.fixture_dropped_scope
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
