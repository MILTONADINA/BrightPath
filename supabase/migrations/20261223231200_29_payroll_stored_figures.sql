-- Feature 29 D29-STORED-FIGURES (ledger BM-200): a payroll run reads every
-- figure from stored, approved records.
--   * payroll_rule_sets gains its approver. Existing rows were written from run
--     requests; they keep NULL and are never read as approved. No row changes.
--   * payroll_pay_terms holds approved pay terms per staff record and school.
-- Backend-only data class (deny-direct RLS). No product route writes either yet.
-- Forward recovery: everything here is new. To withdraw it, ship a later
-- migration that drops the table, its function, the constraint and the two
-- columns; export any approved row first.
BEGIN;

ALTER TABLE public.payroll_rule_sets
  ADD COLUMN IF NOT EXISTS approved_by uuid NULL,
  ADD COLUMN IF NOT EXISTS approved_at timestamptz NULL;
ALTER TABLE public.payroll_rule_sets
  DROP CONSTRAINT IF EXISTS payroll_rule_sets_approval_pair;
ALTER TABLE public.payroll_rule_sets
  ADD CONSTRAINT payroll_rule_sets_approval_pair
  CHECK ((approved_by IS NULL) = (approved_at IS NULL));

CREATE TABLE IF NOT EXISTS public.payroll_pay_terms (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id),
  organization_id uuid NOT NULL,
  employee_id text NOT NULL CHECK (char_length(btrim(employee_id)) BETWEEN 1 AND 128),
  employment_version_id text NOT NULL CHECK (char_length(employment_version_id) BETWEEN 1 AND 128),
  effective_from date NOT NULL,
  effective_to date NULL,
  document jsonb NOT NULL,
  content_digest text NOT NULL CHECK (content_digest ~ '^sha256:[0-9a-f]{64}$'),
  approved_by uuid NOT NULL,
  approved_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT payroll_pay_terms_window CHECK (effective_to IS NULL OR effective_to >= effective_from),
  CONSTRAINT payroll_pay_terms_org_fk FOREIGN KEY (tenant_id, organization_id)
    REFERENCES public.organizations(tenant_id, id)
);

CREATE INDEX IF NOT EXISTS payroll_pay_terms_school_idx
  ON public.payroll_pay_terms (tenant_id, organization_id, effective_from);

-- An approved version is never edited or removed; an open one may only be ended.
CREATE OR REPLACE FUNCTION public.payroll_pay_terms_guard()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF TG_OP = 'UPDATE'
     AND OLD.effective_to IS NULL
     AND NEW.effective_to IS NOT NULL
     AND (to_jsonb(NEW) - 'effective_to') = (to_jsonb(OLD) - 'effective_to')
  THEN
    RETURN NEW;
  END IF;
  RAISE EXCEPTION 'payroll pay terms are append-only';
END;
$$;
REVOKE ALL ON FUNCTION public.payroll_pay_terms_guard() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS payroll_pay_terms_guard ON public.payroll_pay_terms;
CREATE TRIGGER payroll_pay_terms_guard
  BEFORE UPDATE OR DELETE ON public.payroll_pay_terms
  FOR EACH ROW EXECUTE FUNCTION public.payroll_pay_terms_guard();

DROP TRIGGER IF EXISTS payroll_pay_terms_no_truncate ON public.payroll_pay_terms;
CREATE TRIGGER payroll_pay_terms_no_truncate
  BEFORE TRUNCATE ON public.payroll_pay_terms
  FOR EACH STATEMENT EXECUTE FUNCTION public.payroll_core_append_only();

ALTER TABLE public.payroll_pay_terms ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS payroll_pay_terms_deny_direct ON public.payroll_pay_terms;
CREATE POLICY payroll_pay_terms_deny_direct ON public.payroll_pay_terms
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
REVOKE ALL ON public.payroll_pay_terms FROM anon, authenticated;

COMMIT;
