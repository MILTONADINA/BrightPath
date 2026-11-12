-- Fixture: RLS and the policy are created by a DO/EXECUTE loop, which review
-- cannot see (expected: DYNAMIC_DDL and RLS_DISABLED, POLICY_MISSING).
-- Restore path: additive; the down path drops the table.
CREATE TABLE public.fixture_dynamic (
  id               uuid PRIMARY KEY,
  tenant_id        uuid NOT NULL,
  organization_id  uuid NOT NULL
);
CREATE INDEX idx_fixture_dynamic_scope ON public.fixture_dynamic (tenant_id, organization_id);
DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['fixture_dynamic'] LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('CREATE POLICY %I ON public.%I FOR ALL USING (false) WITH CHECK (false)', t || '_deny', t);
  END LOOP;
END;
$$;
