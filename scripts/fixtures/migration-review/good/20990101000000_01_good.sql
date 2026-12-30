-- Fixture: every reviewed property present (expected: no findings).
--
-- Scope classes:
--   fixture_school_notes     SCHOOL         tenant_id + leaf organization_id
--   fixture_catalogue_items  PLATFORM_CATALOGUE  owner: platform operations
--   fixture_fee_payments     SCHOOL         tenant_id + leaf organization_id
--   fixture_grade_versions   SCHOOL         tenant_id + leaf organization_id
--
-- Restore path: additive tables only; forward recovery is a new migration and
-- the down path drops the four tables and the guard function.
BEGIN;

CREATE OR REPLACE FUNCTION public.fixture_append_only_guard()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'fixture.append_only' USING ERRCODE = 'check_violation';
END;
$$;

CREATE TABLE IF NOT EXISTS public.fixture_school_notes (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id        uuid NOT NULL,
  organization_id  uuid NOT NULL,
  body             text NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_fixture_school_notes_scope
  ON public.fixture_school_notes (tenant_id, organization_id);
ALTER TABLE public.fixture_school_notes ENABLE ROW LEVEL SECURITY;
CREATE POLICY fixture_school_notes_deny_direct ON public.fixture_school_notes
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

CREATE TABLE IF NOT EXISTS public.fixture_catalogue_items (
  id    uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code  text NOT NULL UNIQUE
);
ALTER TABLE public.fixture_catalogue_items ENABLE ROW LEVEL SECURITY;
CREATE POLICY fixture_catalogue_items_read ON public.fixture_catalogue_items
  FOR SELECT TO authenticated USING (true);

-- financial history, append-only by trigger
CREATE TABLE IF NOT EXISTS public.fixture_fee_payments (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id        uuid NOT NULL,
  organization_id  uuid NOT NULL,
  amount           numeric(18, 4) NOT NULL,
  CONSTRAINT fixture_fee_payments_scope_key UNIQUE (tenant_id, organization_id, id)
);
CREATE TRIGGER fixture_fee_payments_append_only
  BEFORE UPDATE OR DELETE ON public.fixture_fee_payments
  FOR EACH ROW EXECUTE FUNCTION public.fixture_append_only_guard();
CREATE TRIGGER fixture_fee_payments_no_truncate
  BEFORE TRUNCATE ON public.fixture_fee_payments
  FOR EACH STATEMENT EXECUTE FUNCTION public.fixture_append_only_guard();
ALTER TABLE public.fixture_fee_payments ENABLE ROW LEVEL SECURITY;
CREATE POLICY fixture_fee_payments_deny_direct ON public.fixture_fee_payments
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

-- academic history, superseding versions
CREATE TABLE IF NOT EXISTS public.fixture_grade_versions (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id        uuid NOT NULL,
  organization_id  uuid NOT NULL,
  score            numeric(6, 2) NOT NULL,
  superseded_by    uuid
);
CREATE INDEX IF NOT EXISTS idx_fixture_grade_versions_scope
  ON public.fixture_grade_versions (organization_id, tenant_id, id);
ALTER TABLE public.fixture_grade_versions ENABLE ROW LEVEL SECURITY;
CREATE POLICY fixture_grade_versions_deny_direct ON public.fixture_grade_versions
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

COMMIT;
