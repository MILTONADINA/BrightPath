-- Fixture: tables created without a column list (panel finding 8).
-- fixture_ctas (CREATE TABLE ... AS) and fixture_typed (CREATE TABLE ... OF a
-- type) are reviewed with an unknown column set: no RLS, no policy and a scope
-- that cannot be proven (expected: RLS_DISABLED, POLICY_MISSING, SCOPE_INVALID
-- for each). fixture_part (PARTITION OF) takes the columns and keys of its
-- complete parent, so only its own missing RLS and policy are findings.
-- Restore path: additive; the down path drops the tables and the type.
CREATE TYPE public.fixture_row AS (id uuid, tenant_id uuid);

CREATE TABLE public.fixture_parent (
  id         uuid NOT NULL,
  tenant_id  uuid NOT NULL,
  kind       text NOT NULL,
  CONSTRAINT fixture_parent_scope_key UNIQUE (tenant_id, id, kind)
) PARTITION BY LIST (kind);
ALTER TABLE public.fixture_parent ENABLE ROW LEVEL SECURITY;
CREATE POLICY fixture_parent_deny ON public.fixture_parent
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

CREATE TABLE public.fixture_part PARTITION OF public.fixture_parent FOR VALUES IN ('a');

CREATE TABLE public.fixture_ctas AS SELECT gen_random_uuid() AS id, gen_random_uuid() AS tenant_id;

CREATE TABLE public.fixture_typed OF public.fixture_row;
