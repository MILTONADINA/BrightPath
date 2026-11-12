-- feature-19 finance collection, integration round 2026-11-12.
-- One migration for this round, in independent sections: fee items,
-- obligation batches and due policies; the exact-money ledger
-- (settlements, allocations, adjustments); provider intents, evidence and
-- provider settlements. Each section depends only on earlier migrations.

-- ===== section: fee_items_obligations_due_policies =====

-- feature-19 finance collection: FR-014 fee items, FR-019 obligation batches,
-- FR-017 due policies.
--
-- finance_fee_items: one row per fee-item version. A change is a new row that
--   supersedes the current one (compare-and-set on version); amount, name,
--   category, school, cohort, period, currency and due rule are never edited
--   in place. School (ADR-006 leaf), cohort, academic year and currency are
--   required: nothing applies to all students by default and no discount
--   column exists, so no staff-child or sibling discount can be applied.
-- finance_obligation_batches: one cohort issuance per intent, bound to one
--   PUBLISHED fee_policy_versions row of the same tenant and school.
-- finance_obligation_batch_items: the cohort frozen at capture, one row per
--   learner with its own item intent id (ZERO_OR_ONE) and a visible outcome
--   (pending, issued or refused with a reason). An issued item names exactly
--   one invoice; the invoice is never marked settled by issuance.
-- finance_due_policies: versioned grace, notice, fairness, partial-value,
--   dispute and appeal decisions. An absent or incomplete policy yields no
--   overdue consequence (evaluated in the backend).
--
-- Backend-only (service_role bypasses RLS); client roles are denied directly.
-- Reversible: drop the four tables and their functions; no existing table is
-- altered.
BEGIN;

-- ---------------------------------------------------------------------------
-- finance_fee_items
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.finance_fee_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL,
  item_key uuid NOT NULL,
  version integer NOT NULL CHECK (version >= 1),
  status varchar(20) NOT NULL DEFAULT 'current'
    CHECK (status IN ('current', 'superseded')),
  supersedes_id uuid NULL,
  academic_year_id uuid NOT NULL,
  term_id uuid NULL,
  cohort_grade_level_id uuid NOT NULL,
  name varchar(255) NOT NULL CHECK (char_length(btrim(name)) BETWEEN 1 AND 255),
  category varchar(50) NOT NULL CHECK (char_length(btrim(category)) BETWEEN 1 AND 50),
  amount numeric(15, 2) NOT NULL CHECK (amount > 0),
  currency varchar(3) NOT NULL CHECK (currency ~ '^[A-Z]{3}$'),
  due_rule varchar(30) NOT NULL CHECK (due_rule IN ('day_of_month', 'days_after_issue')),
  due_offset integer NOT NULL,
  intent_id uuid NOT NULL,
  semantic_digest varchar(64) NOT NULL CHECK (semantic_digest ~ '^[0-9a-f]{64}$'),
  created_by uuid NOT NULL,
  superseded_by uuid NULL,
  superseded_at timestamptz NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT finance_fee_items_due_offset_range CHECK (
    (due_rule = 'day_of_month' AND due_offset BETWEEN 1 AND 31)
    OR (due_rule = 'days_after_issue' AND due_offset BETWEEN 1 AND 366)
  ),
  CONSTRAINT finance_fee_items_supersede_shape CHECK (
    (version = 1 AND supersedes_id IS NULL)
    OR (version > 1 AND supersedes_id IS NOT NULL)
  ),
  CONSTRAINT finance_fee_items_status_shape CHECK (
    (status = 'current' AND superseded_by IS NULL AND superseded_at IS NULL)
    OR (status = 'superseded' AND superseded_by IS NOT NULL AND superseded_at IS NOT NULL)
  ),
  CONSTRAINT finance_fee_items_id_tenant_key UNIQUE (id, tenant_id),
  CONSTRAINT finance_fee_items_scope_identity UNIQUE (tenant_id, organization_id, id),
  CONSTRAINT uq_finance_fee_items_intent UNIQUE (tenant_id, intent_id),
  CONSTRAINT uq_finance_fee_items_version UNIQUE (tenant_id, item_key, version),
  CONSTRAINT finance_fee_items_organization_fk FOREIGN KEY (organization_id, tenant_id)
    REFERENCES public.organizations (id, tenant_id) ON DELETE RESTRICT,
  CONSTRAINT finance_fee_items_academic_year_fk FOREIGN KEY (academic_year_id, tenant_id)
    REFERENCES public.academic_years (id, tenant_id) ON DELETE RESTRICT,
  CONSTRAINT finance_fee_items_term_fk FOREIGN KEY (term_id, tenant_id)
    REFERENCES public.terms (id, tenant_id) ON DELETE RESTRICT,
  CONSTRAINT finance_fee_items_grade_level_fk FOREIGN KEY (cohort_grade_level_id, tenant_id)
    REFERENCES public.grade_levels (id, tenant_id) ON DELETE RESTRICT,
  CONSTRAINT finance_fee_items_supersedes_fk FOREIGN KEY (tenant_id, organization_id, supersedes_id)
    REFERENCES public.finance_fee_items (tenant_id, organization_id, id) ON DELETE RESTRICT
);

-- One current version per lineage.
CREATE UNIQUE INDEX IF NOT EXISTS uq_finance_fee_items_current
  ON public.finance_fee_items (tenant_id, item_key)
  WHERE status = 'current';

-- Exact-tuple applicability backstop; the backend also refuses a year-wide
-- item that overlaps a term item of the same identity (and the reverse).
CREATE UNIQUE INDEX IF NOT EXISTS uq_finance_fee_items_applicability
  ON public.finance_fee_items (
    tenant_id,
    organization_id,
    academic_year_id,
    (COALESCE(term_id, '00000000-0000-0000-0000-000000000000'::uuid)),
    cohort_grade_level_id,
    (lower(btrim(category))),
    (lower(btrim(name)))
  )
  WHERE status = 'current';

CREATE INDEX IF NOT EXISTS idx_finance_fee_items_scope
  ON public.finance_fee_items (tenant_id, organization_id, academic_year_id, status, id);

-- A fee-item row is immutable except the single current -> superseded step.
CREATE OR REPLACE FUNCTION public.finance_fee_items_guard_update()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'finance_fee_items rows are append-only' USING ERRCODE = '42501';
  END IF;
  IF OLD.status <> 'current' OR NEW.status <> 'superseded'
     OR NEW.id <> OLD.id OR NEW.tenant_id <> OLD.tenant_id
     OR NEW.organization_id <> OLD.organization_id OR NEW.item_key <> OLD.item_key
     OR NEW.version <> OLD.version
     OR NEW.supersedes_id IS DISTINCT FROM OLD.supersedes_id
     OR NEW.academic_year_id <> OLD.academic_year_id
     OR NEW.term_id IS DISTINCT FROM OLD.term_id
     OR NEW.cohort_grade_level_id <> OLD.cohort_grade_level_id
     OR NEW.name <> OLD.name OR NEW.category <> OLD.category
     OR NEW.amount <> OLD.amount OR NEW.currency <> OLD.currency
     OR NEW.due_rule <> OLD.due_rule OR NEW.due_offset <> OLD.due_offset
     OR NEW.intent_id <> OLD.intent_id OR NEW.semantic_digest <> OLD.semantic_digest
     OR NEW.created_by <> OLD.created_by OR NEW.created_at <> OLD.created_at THEN
    RAISE EXCEPTION 'finance_fee_items: only current -> superseded is permitted'
      USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.finance_fee_items_guard_update() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS finance_fee_items_guard_update ON public.finance_fee_items;
CREATE TRIGGER finance_fee_items_guard_update
  BEFORE UPDATE OR DELETE ON public.finance_fee_items
  FOR EACH ROW EXECUTE FUNCTION public.finance_fee_items_guard_update();

-- ---------------------------------------------------------------------------
-- finance_obligation_batches
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.finance_obligation_batches (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL,
  intent_id uuid NOT NULL,
  semantic_digest varchar(64) NOT NULL CHECK (semantic_digest ~ '^[0-9a-f]{64}$'),
  fee_policy_version_id uuid NOT NULL,
  academic_year_id uuid NOT NULL,
  term_id uuid NULL,
  currency varchar(3) NULL CHECK (currency IS NULL OR currency ~ '^[A-Z]{3}$'),
  issue_date date NOT NULL,
  due_date date NOT NULL CHECK (due_date >= issue_date),
  cohort_digest varchar(64) NOT NULL CHECK (cohort_digest ~ '^[0-9a-f]{64}$'),
  item_count integer NOT NULL CHECK (item_count >= 0),
  status varchar(20) NOT NULL DEFAULT 'running' CHECK (status IN ('running', 'completed')),
  created_by uuid NOT NULL,
  completed_at timestamptz NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT finance_obligation_batches_completion_shape CHECK (
    (status = 'running' AND completed_at IS NULL)
    OR (status = 'completed' AND completed_at IS NOT NULL)
  ),
  CONSTRAINT finance_obligation_batches_id_tenant_key UNIQUE (id, tenant_id),
  CONSTRAINT finance_obligation_batches_scope_identity UNIQUE (tenant_id, organization_id, id),
  CONSTRAINT uq_finance_obligation_batches_intent UNIQUE (tenant_id, intent_id),
  CONSTRAINT finance_obligation_batches_organization_fk FOREIGN KEY (organization_id, tenant_id)
    REFERENCES public.organizations (id, tenant_id) ON DELETE RESTRICT,
  CONSTRAINT finance_obligation_batches_version_fk FOREIGN KEY (fee_policy_version_id, tenant_id)
    REFERENCES public.fee_policy_versions (id, tenant_id) ON DELETE RESTRICT,
  CONSTRAINT finance_obligation_batches_academic_year_fk FOREIGN KEY (academic_year_id, tenant_id)
    REFERENCES public.academic_years (id, tenant_id) ON DELETE RESTRICT,
  CONSTRAINT finance_obligation_batches_term_fk FOREIGN KEY (term_id, tenant_id)
    REFERENCES public.terms (id, tenant_id) ON DELETE RESTRICT
);

CREATE INDEX IF NOT EXISTS idx_finance_obligation_batches_scope
  ON public.finance_obligation_batches (tenant_id, organization_id, status, id);

-- A batch binds only a PUBLISHED version of the same tenant, school and year.
-- A draft can never issue (BP-BLUEPRINT-0251-R02-AC-001).
CREATE OR REPLACE FUNCTION public.finance_obligation_batches_guard()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'finance_obligation_batches rows are append-only' USING ERRCODE = '42501';
  END IF;
  IF TG_OP = 'UPDATE' THEN
    IF NEW.id <> OLD.id OR NEW.tenant_id <> OLD.tenant_id
       OR NEW.organization_id <> OLD.organization_id OR NEW.intent_id <> OLD.intent_id
       OR NEW.semantic_digest <> OLD.semantic_digest
       OR NEW.fee_policy_version_id <> OLD.fee_policy_version_id
       OR NEW.academic_year_id <> OLD.academic_year_id
       OR NEW.term_id IS DISTINCT FROM OLD.term_id
       OR NEW.currency IS DISTINCT FROM OLD.currency
       OR NEW.issue_date <> OLD.issue_date OR NEW.due_date <> OLD.due_date
       OR NEW.cohort_digest <> OLD.cohort_digest OR NEW.item_count <> OLD.item_count
       OR NEW.created_by <> OLD.created_by OR NEW.created_at <> OLD.created_at
       OR (OLD.status = 'completed' AND NEW.status <> 'completed') THEN
      RAISE EXCEPTION 'finance_obligation_batches: the captured batch is frozen'
        USING ERRCODE = '42501';
    END IF;
    RETURN NEW;
  END IF;
  IF NOT EXISTS (
    SELECT 1
      FROM public.fee_policy_versions AS v
     WHERE v.id = NEW.fee_policy_version_id
       AND v.tenant_id = NEW.tenant_id
       AND v.status = 'published'
       AND v.organization_id = NEW.organization_id
       AND v.academic_year_id = NEW.academic_year_id
  ) THEN
    RAISE EXCEPTION 'finance_obligation_batches: a published fee-policy version of this school is required'
      USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.finance_obligation_batches_guard() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS finance_obligation_batches_guard ON public.finance_obligation_batches;
CREATE TRIGGER finance_obligation_batches_guard
  BEFORE INSERT OR UPDATE OR DELETE ON public.finance_obligation_batches
  FOR EACH ROW EXECUTE FUNCTION public.finance_obligation_batches_guard();

-- ---------------------------------------------------------------------------
-- finance_obligation_batch_items
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.finance_obligation_batch_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL,
  batch_id uuid NOT NULL,
  sequence integer NOT NULL CHECK (sequence >= 1),
  item_intent_id uuid NOT NULL,
  student_id uuid NOT NULL,
  enrollment_id uuid NULL,
  payer_ref varchar(120) NULL,
  source_fee_item_ids uuid[] NOT NULL DEFAULT '{}',
  outcome varchar(20) NOT NULL DEFAULT 'pending'
    CHECK (outcome IN ('pending', 'issued', 'refused')),
  refusal_reason varchar(40) NULL CHECK (
    refusal_reason IS NULL OR refusal_reason IN (
      'missing_currency',
      'duplicate_payer_linkage',
      'no_payer_linkage',
      'stale_enrollment',
      'student_out_of_scope',
      'existing_obligation'
    )
  ),
  invoice_id uuid NULL REFERENCES public.invoices(id) ON DELETE RESTRICT,
  amount numeric(15, 2) NULL CHECK (amount IS NULL OR amount > 0),
  currency varchar(3) NULL CHECK (currency IS NULL OR currency ~ '^[A-Z]{3}$'),
  decided_at timestamptz NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT finance_obligation_batch_items_outcome_shape CHECK (
    (outcome = 'pending' AND invoice_id IS NULL AND refusal_reason IS NULL AND decided_at IS NULL)
    OR (outcome = 'issued' AND invoice_id IS NOT NULL AND refusal_reason IS NULL
        AND amount IS NOT NULL AND currency IS NOT NULL AND decided_at IS NOT NULL)
    OR (outcome = 'refused' AND invoice_id IS NULL AND refusal_reason IS NOT NULL
        AND decided_at IS NOT NULL)
  ),
  CONSTRAINT uq_finance_obligation_batch_items_intent UNIQUE (tenant_id, item_intent_id),
  CONSTRAINT uq_finance_obligation_batch_items_student UNIQUE (tenant_id, batch_id, student_id),
  CONSTRAINT uq_finance_obligation_batch_items_sequence UNIQUE (tenant_id, batch_id, sequence),
  CONSTRAINT uq_finance_obligation_batch_items_invoice UNIQUE (invoice_id),
  CONSTRAINT finance_obligation_batch_items_batch_fk FOREIGN KEY (tenant_id, organization_id, batch_id)
    REFERENCES public.finance_obligation_batches (tenant_id, organization_id, id) ON DELETE RESTRICT,
  CONSTRAINT finance_obligation_batch_items_student_fk FOREIGN KEY (tenant_id, organization_id, student_id)
    REFERENCES public.students (tenant_id, organization_id, id) ON DELETE RESTRICT
);

CREATE INDEX IF NOT EXISTS idx_finance_obligation_batch_items_batch
  ON public.finance_obligation_batch_items (tenant_id, organization_id, batch_id, outcome, sequence);

CREATE INDEX IF NOT EXISTS idx_finance_obligation_batch_items_fee_items
  ON public.finance_obligation_batch_items USING gin (source_fee_item_ids);

-- A captured item is frozen; only its single pending -> issued/refused step
-- is permitted, so a retry can never recapture a different cohort.
CREATE OR REPLACE FUNCTION public.finance_obligation_batch_items_guard_update()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'finance_obligation_batch_items rows are append-only' USING ERRCODE = '42501';
  END IF;
  IF OLD.outcome <> 'pending' OR NEW.outcome = 'pending'
     OR NEW.id <> OLD.id OR NEW.tenant_id <> OLD.tenant_id
     OR NEW.organization_id <> OLD.organization_id OR NEW.batch_id <> OLD.batch_id
     OR NEW.sequence <> OLD.sequence OR NEW.item_intent_id <> OLD.item_intent_id
     OR NEW.student_id <> OLD.student_id
     OR NEW.enrollment_id IS DISTINCT FROM OLD.enrollment_id
     OR NEW.payer_ref IS DISTINCT FROM OLD.payer_ref
     OR NEW.source_fee_item_ids <> OLD.source_fee_item_ids
     OR NEW.created_at <> OLD.created_at THEN
    RAISE EXCEPTION 'finance_obligation_batch_items: only pending -> issued/refused is permitted'
      USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.finance_obligation_batch_items_guard_update() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS finance_obligation_batch_items_guard_update ON public.finance_obligation_batch_items;
CREATE TRIGGER finance_obligation_batch_items_guard_update
  BEFORE UPDATE OR DELETE ON public.finance_obligation_batch_items
  FOR EACH ROW EXECUTE FUNCTION public.finance_obligation_batch_items_guard_update();

-- ---------------------------------------------------------------------------
-- finance_due_policies
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.finance_due_policies (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL,
  policy_key uuid NOT NULL,
  version integer NOT NULL CHECK (version >= 1),
  status varchar(20) NOT NULL DEFAULT 'current'
    CHECK (status IN ('current', 'superseded')),
  supersedes_id uuid NULL,
  grace_days integer NULL CHECK (grace_days IS NULL OR grace_days BETWEEN 0 AND 366),
  notice_days integer NULL CHECK (notice_days IS NULL OR notice_days BETWEEN 0 AND 366),
  fairness_rule_ref varchar(120) NULL,
  partial_value_rule_ref varchar(120) NULL,
  dispute_rule_ref varchar(120) NULL,
  appeal_rule_ref varchar(120) NULL,
  allowed_consequences text[] NOT NULL DEFAULT '{}'
    CHECK (allowed_consequences <@ ARRAY['overdue_label', 'reminder']::text[]),
  approval_reference varchar(120) NOT NULL CHECK (char_length(btrim(approval_reference)) >= 1),
  intent_id uuid NOT NULL,
  semantic_digest varchar(64) NOT NULL CHECK (semantic_digest ~ '^[0-9a-f]{64}$'),
  created_by uuid NOT NULL,
  superseded_by uuid NULL,
  superseded_at timestamptz NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT finance_due_policies_supersede_shape CHECK (
    (version = 1 AND supersedes_id IS NULL)
    OR (version > 1 AND supersedes_id IS NOT NULL)
  ),
  CONSTRAINT finance_due_policies_status_shape CHECK (
    (status = 'current' AND superseded_by IS NULL AND superseded_at IS NULL)
    OR (status = 'superseded' AND superseded_by IS NOT NULL AND superseded_at IS NOT NULL)
  ),
  CONSTRAINT finance_due_policies_scope_identity UNIQUE (tenant_id, organization_id, id),
  CONSTRAINT uq_finance_due_policies_intent UNIQUE (tenant_id, intent_id),
  CONSTRAINT uq_finance_due_policies_version UNIQUE (tenant_id, policy_key, version),
  CONSTRAINT finance_due_policies_organization_fk FOREIGN KEY (organization_id, tenant_id)
    REFERENCES public.organizations (id, tenant_id) ON DELETE RESTRICT,
  CONSTRAINT finance_due_policies_supersedes_fk FOREIGN KEY (tenant_id, organization_id, supersedes_id)
    REFERENCES public.finance_due_policies (tenant_id, organization_id, id) ON DELETE RESTRICT
);

-- One current due policy per school.
CREATE UNIQUE INDEX IF NOT EXISTS uq_finance_due_policies_current_school
  ON public.finance_due_policies (tenant_id, organization_id)
  WHERE status = 'current';

CREATE OR REPLACE FUNCTION public.finance_due_policies_guard_update()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'finance_due_policies rows are append-only' USING ERRCODE = '42501';
  END IF;
  IF OLD.status <> 'current' OR NEW.status <> 'superseded'
     OR NEW.id <> OLD.id OR NEW.tenant_id <> OLD.tenant_id
     OR NEW.organization_id <> OLD.organization_id OR NEW.policy_key <> OLD.policy_key
     OR NEW.version <> OLD.version
     OR NEW.supersedes_id IS DISTINCT FROM OLD.supersedes_id
     OR NEW.grace_days IS DISTINCT FROM OLD.grace_days
     OR NEW.notice_days IS DISTINCT FROM OLD.notice_days
     OR NEW.fairness_rule_ref IS DISTINCT FROM OLD.fairness_rule_ref
     OR NEW.partial_value_rule_ref IS DISTINCT FROM OLD.partial_value_rule_ref
     OR NEW.dispute_rule_ref IS DISTINCT FROM OLD.dispute_rule_ref
     OR NEW.appeal_rule_ref IS DISTINCT FROM OLD.appeal_rule_ref
     OR NEW.allowed_consequences <> OLD.allowed_consequences
     OR NEW.approval_reference <> OLD.approval_reference
     OR NEW.intent_id <> OLD.intent_id OR NEW.semantic_digest <> OLD.semantic_digest
     OR NEW.created_by <> OLD.created_by OR NEW.created_at <> OLD.created_at THEN
    RAISE EXCEPTION 'finance_due_policies: only current -> superseded is permitted'
      USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.finance_due_policies_guard_update() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS finance_due_policies_guard_update ON public.finance_due_policies;
CREATE TRIGGER finance_due_policies_guard_update
  BEFORE UPDATE OR DELETE ON public.finance_due_policies
  FOR EACH ROW EXECUTE FUNCTION public.finance_due_policies_guard_update();

-- ---------------------------------------------------------------------------
-- Row level security: static, one block per table; client roles denied.
-- ---------------------------------------------------------------------------
ALTER TABLE public.finance_fee_items ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS finance_fee_items_deny_direct ON public.finance_fee_items;
CREATE POLICY finance_fee_items_deny_direct ON public.finance_fee_items
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);
REVOKE ALL ON public.finance_fee_items FROM anon, authenticated;

ALTER TABLE public.finance_obligation_batches ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS finance_obligation_batches_deny_direct ON public.finance_obligation_batches;
CREATE POLICY finance_obligation_batches_deny_direct ON public.finance_obligation_batches
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);
REVOKE ALL ON public.finance_obligation_batches FROM anon, authenticated;

ALTER TABLE public.finance_obligation_batch_items ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS finance_obligation_batch_items_deny_direct ON public.finance_obligation_batch_items;
CREATE POLICY finance_obligation_batch_items_deny_direct ON public.finance_obligation_batch_items
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);
REVOKE ALL ON public.finance_obligation_batch_items FROM anon, authenticated;

ALTER TABLE public.finance_due_policies ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS finance_due_policies_deny_direct ON public.finance_due_policies;
CREATE POLICY finance_due_policies_deny_direct ON public.finance_due_policies
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);
REVOKE ALL ON public.finance_due_policies FROM anon, authenticated;

-- Append-only facts: no TRUNCATE from any role.
REVOKE TRUNCATE ON public.finance_fee_items FROM PUBLIC, anon, authenticated, service_role;
REVOKE TRUNCATE ON public.finance_obligation_batches FROM PUBLIC, anon, authenticated, service_role;
REVOKE TRUNCATE ON public.finance_obligation_batch_items FROM PUBLIC, anon, authenticated, service_role;
REVOKE TRUNCATE ON public.finance_due_policies FROM PUBLIC, anon, authenticated, service_role;

COMMIT;
