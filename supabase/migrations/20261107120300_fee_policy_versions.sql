-- BP-FEE-POLICY-DRAFT-001 / BP-FEE-POLICY-PUBLISH-001 (owner decision LB-06-F06 Option B).
-- A fee policy is versioned: a 'draft' row is the single editable working copy
-- (one per policy_id); publishing inserts an immutable 'published' row that
-- freezes the exact revision it was published from. Published rows can never be
-- updated or deleted, so editing a draft cannot change a prior published
-- interpretation (BP-FEE-POLICY-DRAFT-AC-001).
BEGIN;

CREATE TABLE IF NOT EXISTS public.fee_policy_versions (
  id                    uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id             uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  policy_id             uuid NOT NULL,
  status                text NOT NULL CHECK (status IN ('draft', 'published')),
  revision              integer NOT NULL CHECK (revision >= 1),
  version_no            integer CHECK (version_no IS NULL OR version_no >= 1),
  organization_id       uuid REFERENCES public.organizations(id) ON DELETE CASCADE,
  academic_year_id      uuid NOT NULL REFERENCES public.academic_years(id) ON DELETE CASCADE,
  name                  varchar(255) NOT NULL CHECK (btrim(name) <> ''),
  cohort_grade_level_id uuid REFERENCES public.grade_levels(id) ON DELETE CASCADE,
  cohort_all_grades     boolean NOT NULL DEFAULT false,
  currency              varchar(3) CHECK (currency IS NULL OR currency ~ '^[A-Z]{3}$'),
  due_rule              text CHECK (due_rule IS NULL OR due_rule IN ('day_of_month', 'days_after_issue')),
  due_offset            integer,
  discount_precedence   text[] NOT NULL DEFAULT '{}' CHECK (cardinality(discount_precedence) <= 10),
  fee_structure_ids     uuid[] NOT NULL DEFAULT '{}' CHECK (cardinality(fee_structure_ids) <= 100),
  lines                 jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(lines) = 'array'),
  created_by            uuid NOT NULL,
  updated_by            uuid NOT NULL,
  published_by          uuid,
  published_at          timestamptz,
  created_at            timestamptz NOT NULL DEFAULT now(),
  updated_at            timestamptz NOT NULL DEFAULT now(),
  -- Due rule and offset are set together and stay within their unit's range.
  CONSTRAINT fee_policy_due_rule_coherent CHECK (
    (due_rule IS NULL AND due_offset IS NULL)
    OR (due_rule = 'day_of_month' AND due_offset BETWEEN 1 AND 31)
    OR (due_rule = 'days_after_issue' AND due_offset BETWEEN 1 AND 366)
  ),
  -- Cohort is exactly one of: a grade level, or an explicit all-grades flag.
  CONSTRAINT fee_policy_cohort_exclusive CHECK (
    NOT (cohort_grade_level_id IS NOT NULL AND cohort_all_grades)
  ),
  -- A published version is complete: no ambiguous cohort, currency, due rule or
  -- discount precedence, and at least one fee line (BP-FEE-POLICY-DRAFT-AC-001).
  CONSTRAINT fee_policy_published_complete CHECK (
    status = 'draft'
    OR (
      version_no IS NOT NULL
      AND published_by IS NOT NULL
      AND published_at IS NOT NULL
      AND (cohort_grade_level_id IS NOT NULL OR cohort_all_grades)
      AND currency IS NOT NULL
      AND due_rule IS NOT NULL
      AND cardinality(discount_precedence) >= 1
      AND cardinality(fee_structure_ids) >= 1
      AND jsonb_array_length(lines) >= 1
    )
  ),
  CONSTRAINT fee_policy_versions_id_tenant_key UNIQUE (id, tenant_id)
);

-- At most one editable working copy per policy.
CREATE UNIQUE INDEX IF NOT EXISTS uq_fee_policy_one_draft
  ON public.fee_policy_versions (policy_id) WHERE status = 'draft';

-- Concurrent publication of the same revision freezes exactly one version.
CREATE UNIQUE INDEX IF NOT EXISTS uq_fee_policy_published_revision
  ON public.fee_policy_versions (policy_id, revision) WHERE status = 'published';

CREATE UNIQUE INDEX IF NOT EXISTS uq_fee_policy_published_version_no
  ON public.fee_policy_versions (policy_id, version_no) WHERE status = 'published';

CREATE INDEX IF NOT EXISTS idx_fee_policy_versions_tenant_year
  ON public.fee_policy_versions (tenant_id, academic_year_id, status, created_at DESC, id DESC);

-- Published versions are immutable. Drafts may be edited or discarded, but a
-- draft can never be converted in place into a published version.
CREATE OR REPLACE FUNCTION public.fee_policy_versions_guard()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    IF OLD.status = 'published' THEN
      RAISE EXCEPTION 'published fee policy versions are immutable'
        USING ERRCODE = 'check_violation';
    END IF;
    RETURN OLD;
  END IF;
  IF OLD.status = 'published' OR NEW.status <> OLD.status THEN
    RAISE EXCEPTION 'published fee policy versions are immutable'
      USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS fee_policy_versions_guard ON public.fee_policy_versions;
CREATE TRIGGER fee_policy_versions_guard
  BEFORE UPDATE OR DELETE ON public.fee_policy_versions
  FOR EACH ROW EXECUTE FUNCTION public.fee_policy_versions_guard();

-- Client roles get no direct access; the NestJS backend (service_role) is the
-- only reader and writer, and it predicates every query on tenant and school.
ALTER TABLE public.fee_policy_versions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS fee_policy_versions_deny_direct ON public.fee_policy_versions;
CREATE POLICY fee_policy_versions_deny_direct ON public.fee_policy_versions
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

-- An invoice issued from a published version references it, and only a version
-- of the same tenant (composite key).
ALTER TABLE public.invoices ADD COLUMN IF NOT EXISTS fee_policy_version_id uuid;

ALTER TABLE public.invoices DROP CONSTRAINT IF EXISTS invoices_fee_policy_version_tenant_fk;
ALTER TABLE public.invoices ADD CONSTRAINT invoices_fee_policy_version_tenant_fk
  FOREIGN KEY (fee_policy_version_id, tenant_id)
  REFERENCES public.fee_policy_versions (id, tenant_id);

CREATE INDEX IF NOT EXISTS idx_invoices_fee_policy_version
  ON public.invoices (fee_policy_version_id) WHERE fee_policy_version_id IS NOT NULL;

COMMIT;
