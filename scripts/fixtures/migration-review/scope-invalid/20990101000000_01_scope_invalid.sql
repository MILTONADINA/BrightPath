-- Fixture: a table without tenant_id that declares no closed catalogue class,
-- and a closed-class table with no owner (expected: SCOPE_INVALID twice).
--
--   fixture_ownerless_catalogue  CONTROL_PLANE
--
-- Forward recovery: additive; the down path drops both tables.
CREATE TABLE public.fixture_unscoped (
  id    uuid PRIMARY KEY,
  body  text NOT NULL
);
ALTER TABLE public.fixture_unscoped ENABLE ROW LEVEL SECURITY;
CREATE POLICY fixture_unscoped_deny_direct ON public.fixture_unscoped
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

CREATE TABLE public.fixture_ownerless_catalogue (
  id    uuid PRIMARY KEY,
  code  text NOT NULL
);
ALTER TABLE public.fixture_ownerless_catalogue ENABLE ROW LEVEL SECURITY;
CREATE POLICY fixture_ownerless_catalogue_deny_direct ON public.fixture_ownerless_catalogue
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
