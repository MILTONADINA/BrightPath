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

-- ===== section: collection_settlements_allocations =====

-- feature-19 finance collection: the separate exact-money ledger
-- (FR-010, FR-018, FR-022, FR-028, US-19.4, US-19.5, US-19.9).
--
-- collection_settlements: settlement is its own state. Only state 'captured'
--   (conclusive authenticated provider evidence) or 'manual' (a manual
--   recording) is settled value; 'accepted' and 'indeterminate' are not and
--   allocate nothing. Amount, currency, learner, payer and school never change.
-- ledger_allocations: explicit, append-only allocation facts from one settlement
--   to one obligation (invoice). kind 'unwind' is an appended reversal of an
--   earlier allocation; nothing is updated or deleted. Total net allocation is
--   bounded by the settlement's remaining value and the obligation headroom
--   (deferred constraint trigger backstop for the service compare-and-set).
--   No row may carry an automatic policy reference: no allocation policy is
--   approved, so every allocation is an explicit actor decision.
-- ledger_adjustments: credit / waiver / refund / reversal facts. A credit is
--   never payment and never writes invoices.amount_paid. The approver differs
--   from the requester. Only the single decision transition
--   requested -> applied | rejected is permitted; facts are never deleted.
-- Backend-only (service_role bypasses RLS); client roles are denied directly.
-- Reversible: drop the three tables and the four functions (no existing table
-- is altered).
BEGIN;

CREATE TABLE IF NOT EXISTS public.collection_settlements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  student_id uuid NOT NULL REFERENCES public.students(id) ON DELETE RESTRICT,
  payer_ref uuid NULL,
  amount numeric(15, 2) NOT NULL CHECK (amount > 0),
  currency varchar(3) NOT NULL CHECK (currency ~ '^[A-Z]{3}$'),
  state varchar(20) NOT NULL CHECK (state IN ('accepted', 'indeterminate', 'captured', 'manual', 'failed')),
  origin varchar(20) NOT NULL CHECK (origin IN ('manual', 'provider')),
  source_payment_id uuid NULL REFERENCES public.payments(id) ON DELETE RESTRICT,
  provider_account_ref varchar(120) NULL,
  evidence_ref varchar(200) NULL,
  bank_reference varchar(255) NULL,
  intent_id uuid NOT NULL,
  semantic_digest varchar(64) NOT NULL CHECK (semantic_digest ~ '^[0-9a-f]{64}$'),
  recorded_by uuid NULL,
  version integer NOT NULL DEFAULT 1 CHECK (version >= 1),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT uq_collection_settlements_intent UNIQUE (tenant_id, intent_id),
  CONSTRAINT uq_collection_settlements_bank_reference UNIQUE (tenant_id, organization_id, bank_reference),
  CONSTRAINT collection_settlements_origin_shape CHECK (
    (origin = 'manual' AND state = 'manual' AND recorded_by IS NOT NULL)
    OR (origin = 'provider' AND state <> 'manual' AND provider_account_ref IS NOT NULL
        AND (state NOT IN ('captured') OR evidence_ref IS NOT NULL))
  )
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_collection_settlements_scope_id
  ON public.collection_settlements (tenant_id, organization_id, id);
CREATE INDEX IF NOT EXISTS idx_collection_settlements_student
  ON public.collection_settlements (tenant_id, organization_id, student_id, state);
CREATE INDEX IF NOT EXISTS idx_collection_settlements_currency
  ON public.collection_settlements (tenant_id, organization_id, currency, state);

CREATE TABLE IF NOT EXISTS public.ledger_adjustments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  kind varchar(20) NOT NULL CHECK (kind IN ('credit', 'waiver', 'refund', 'reversal')),
  origin varchar(20) NOT NULL CHECK (origin IN ('manual', 'provider', 'credit_note')),
  source_id uuid NULL,
  obligation_id uuid NULL REFERENCES public.invoices(id) ON DELETE RESTRICT,
  settlement_id uuid NULL,
  student_id uuid NOT NULL REFERENCES public.students(id) ON DELETE RESTRICT,
  payer_ref uuid NULL,
  amount numeric(15, 2) NOT NULL CHECK (amount > 0),
  currency varchar(3) NOT NULL CHECK (currency ~ '^[A-Z]{3}$'),
  status varchar(20) NOT NULL DEFAULT 'requested' CHECK (status IN ('requested', 'applied', 'rejected')),
  reason text NOT NULL CHECK (char_length(btrim(reason)) BETWEEN 3 AND 500),
  correction_of varchar(120) NULL,
  evidence_ref varchar(200) NULL,
  headroom_ref varchar(80) NOT NULL,
  unwind_plan jsonb NULL CHECK (unwind_plan IS NULL OR jsonb_typeof(unwind_plan) = 'array'),
  intent_id uuid NOT NULL,
  semantic_digest varchar(64) NOT NULL CHECK (semantic_digest ~ '^[0-9a-f]{64}$'),
  requested_by uuid NULL,
  requested_at timestamptz NOT NULL DEFAULT now(),
  approved_by uuid NULL,
  decided_at timestamptz NULL,
  decision_intent_id uuid NULL,
  decision_digest varchar(64) NULL,
  version integer NOT NULL DEFAULT 1 CHECK (version >= 1),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT uq_ledger_adjustments_intent UNIQUE (tenant_id, intent_id),
  CONSTRAINT uq_ledger_adjustments_decision_intent UNIQUE (tenant_id, decision_intent_id),
  CONSTRAINT fk_ledger_adjustments_settlement FOREIGN KEY (tenant_id, organization_id, settlement_id)
    REFERENCES public.collection_settlements (tenant_id, organization_id, id) ON DELETE RESTRICT,
  -- Credits target an obligation; refunds and reversals target a settlement.
  CONSTRAINT ledger_adjustments_target_shape CHECK (
    (kind IN ('credit', 'waiver') AND obligation_id IS NOT NULL AND settlement_id IS NULL)
    OR (kind IN ('refund', 'reversal') AND settlement_id IS NOT NULL AND obligation_id IS NULL)
  ),
  -- A human request names its requester; only a provider fact may omit it,
  -- and then it must name authenticated evidence.
  CONSTRAINT ledger_adjustments_authority_shape CHECK (
    (origin <> 'provider' AND requested_by IS NOT NULL)
    OR (origin = 'provider' AND evidence_ref IS NOT NULL)
  ),
  -- Separation of duties: approver differs from requester.
  CONSTRAINT ledger_adjustments_decision_shape CHECK (
    (status = 'requested' AND approved_by IS NULL AND decided_at IS NULL AND decision_intent_id IS NULL)
    OR (status <> 'requested' AND decided_at IS NOT NULL
        AND (approved_by IS NULL OR requested_by IS NULL OR approved_by <> requested_by)
        AND (origin = 'credit_note' OR origin = 'provider' OR approved_by IS NOT NULL))
  )
);

CREATE INDEX IF NOT EXISTS idx_ledger_adjustments_obligation
  ON public.ledger_adjustments (tenant_id, organization_id, obligation_id, kind, status);
CREATE INDEX IF NOT EXISTS idx_ledger_adjustments_settlement
  ON public.ledger_adjustments (tenant_id, organization_id, settlement_id, kind, status);

CREATE TABLE IF NOT EXISTS public.ledger_allocations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  settlement_id uuid NOT NULL,
  obligation_id uuid NOT NULL REFERENCES public.invoices(id) ON DELETE RESTRICT,
  student_id uuid NOT NULL REFERENCES public.students(id) ON DELETE RESTRICT,
  kind varchar(10) NOT NULL CHECK (kind IN ('allocate', 'unwind')),
  amount numeric(15, 2) NOT NULL CHECK (amount > 0),
  currency varchar(3) NOT NULL CHECK (currency ~ '^[A-Z]{3}$'),
  intent_id uuid NOT NULL,
  semantic_digest varchar(64) NOT NULL CHECK (semantic_digest ~ '^[0-9a-f]{64}$'),
  cause_adjustment_id uuid NULL REFERENCES public.ledger_adjustments(id) ON DELETE RESTRICT,
  -- No allocation policy is approved: every row is an explicit actor decision.
  policy_ref varchar(120) NULL CHECK (policy_ref IS NULL),
  allocated_by uuid NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT uq_ledger_allocations_intent UNIQUE (tenant_id, intent_id, obligation_id, kind),
  CONSTRAINT fk_ledger_allocations_settlement FOREIGN KEY (tenant_id, organization_id, settlement_id)
    REFERENCES public.collection_settlements (tenant_id, organization_id, id) ON DELETE RESTRICT,
  CONSTRAINT ledger_allocations_authority_shape CHECK (
    (kind = 'allocate' AND allocated_by IS NOT NULL AND cause_adjustment_id IS NULL)
    OR (kind = 'unwind' AND cause_adjustment_id IS NOT NULL)
  )
);

CREATE INDEX IF NOT EXISTS idx_ledger_allocations_settlement
  ON public.ledger_allocations (tenant_id, organization_id, settlement_id, id);
CREATE INDEX IF NOT EXISTS idx_ledger_allocations_obligation
  ON public.ledger_allocations (tenant_id, organization_id, obligation_id);

-- Allocation facts are append-only.
CREATE OR REPLACE FUNCTION public.ledger_allocations_append_only()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  RAISE EXCEPTION 'ledger_allocations is append-only' USING ERRCODE = '42501';
END;
$$;

DROP TRIGGER IF EXISTS trg_ledger_allocations_append_only ON public.ledger_allocations;
CREATE TRIGGER trg_ledger_allocations_append_only
  BEFORE UPDATE OR DELETE ON public.ledger_allocations
  FOR EACH ROW EXECUTE FUNCTION public.ledger_allocations_append_only();

-- Adjustments: one decision transition only; the fact itself never changes.
CREATE OR REPLACE FUNCTION public.ledger_adjustments_guard_transition()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'ledger_adjustments is append-only' USING ERRCODE = '42501';
  END IF;
  IF OLD.status <> 'requested'
     OR NEW.status NOT IN ('applied', 'rejected')
     OR NEW.kind IS DISTINCT FROM OLD.kind
     OR NEW.origin IS DISTINCT FROM OLD.origin
     OR NEW.amount IS DISTINCT FROM OLD.amount
     OR NEW.currency IS DISTINCT FROM OLD.currency
     OR NEW.obligation_id IS DISTINCT FROM OLD.obligation_id
     OR NEW.settlement_id IS DISTINCT FROM OLD.settlement_id
     OR NEW.student_id IS DISTINCT FROM OLD.student_id
     OR NEW.payer_ref IS DISTINCT FROM OLD.payer_ref
     OR NEW.tenant_id IS DISTINCT FROM OLD.tenant_id
     OR NEW.organization_id IS DISTINCT FROM OLD.organization_id
     OR NEW.requested_by IS DISTINCT FROM OLD.requested_by
     OR NEW.intent_id IS DISTINCT FROM OLD.intent_id THEN
    RAISE EXCEPTION 'ledger adjustment facts admit only one decision transition'
      USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_ledger_adjustments_guard_transition ON public.ledger_adjustments;
CREATE TRIGGER trg_ledger_adjustments_guard_transition
  BEFORE UPDATE OR DELETE ON public.ledger_adjustments
  FOR EACH ROW EXECUTE FUNCTION public.ledger_adjustments_guard_transition();

-- Settlements: identity and money never change; only a provider settlement
-- may move accepted/indeterminate -> captured/failed/indeterminate. No delete.
CREATE OR REPLACE FUNCTION public.collection_settlements_guard_transition()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'collection_settlements is append-only' USING ERRCODE = '42501';
  END IF;
  IF NEW.amount IS DISTINCT FROM OLD.amount
     OR NEW.currency IS DISTINCT FROM OLD.currency
     OR NEW.student_id IS DISTINCT FROM OLD.student_id
     OR NEW.payer_ref IS DISTINCT FROM OLD.payer_ref
     OR NEW.tenant_id IS DISTINCT FROM OLD.tenant_id
     OR NEW.organization_id IS DISTINCT FROM OLD.organization_id
     OR NEW.origin IS DISTINCT FROM OLD.origin
     OR NEW.intent_id IS DISTINCT FROM OLD.intent_id
     OR (NEW.state IS DISTINCT FROM OLD.state
         AND NOT (OLD.state IN ('accepted', 'indeterminate')
                  AND NEW.state IN ('indeterminate', 'captured', 'failed'))) THEN
    RAISE EXCEPTION 'ledger settlement facts admit only a provider outcome transition'
      USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_collection_settlements_guard_transition ON public.collection_settlements;
CREATE TRIGGER trg_collection_settlements_guard_transition
  BEFORE UPDATE OR DELETE ON public.collection_settlements
  FOR EACH ROW EXECUTE FUNCTION public.collection_settlements_guard_transition();

-- Headroom backstop (deferred to commit, so a reversal plus its unwinds commit
-- together). For every touched settlement and obligation:
--   settlement: net allocated + applied/pending refunds and reversals <= amount,
--               and nothing is allocated from a non-settled state;
--   obligation: net allocated + credits/waivers (applied or pending)
--               + legacy amount_paid <= total_amount, in one currency.
CREATE OR REPLACE FUNCTION public.ledger_assert_headroom()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
DECLARE
  v_settlement_id uuid;
  v_obligation_id uuid;
  v_amount numeric(15, 2);
  v_state varchar(20);
  v_used numeric(15, 2);
  v_total numeric(15, 2);
  v_legacy numeric(15, 2);
  v_currency varchar(3);
BEGIN
  -- Both ledger_allocations and ledger_adjustments carry these two columns.
  v_settlement_id := NEW.settlement_id;
  v_obligation_id := NEW.obligation_id;

  IF v_settlement_id IS NOT NULL THEN
    SELECT s.amount, s.state, s.currency INTO v_amount, v_state, v_currency
      FROM public.collection_settlements s
     WHERE s.id = v_settlement_id AND s.tenant_id = NEW.tenant_id
       AND s.organization_id = NEW.organization_id;
    IF v_currency IS DISTINCT FROM NEW.currency THEN
      RAISE EXCEPTION 'ledger currency differs from the settlement currency' USING ERRCODE = '23514';
    END IF;
    SELECT COALESCE(SUM(CASE WHEN a.kind = 'allocate' THEN a.amount ELSE -a.amount END), 0)
      INTO v_used
      FROM public.ledger_allocations a
     WHERE a.settlement_id = v_settlement_id AND a.tenant_id = NEW.tenant_id
       AND a.organization_id = NEW.organization_id;
    IF v_used > 0 AND v_state NOT IN ('captured', 'manual') THEN
      RAISE EXCEPTION 'allocation from a non-settled settlement' USING ERRCODE = '23514';
    END IF;
    -- Applied returns count in full; a pending return reserves its amount net
    -- of the allocations its explicit unwind plan releases on approval.
    v_used := v_used + COALESCE((
      SELECT SUM(j.amount) FROM public.ledger_adjustments j
       WHERE j.settlement_id = v_settlement_id AND j.tenant_id = NEW.tenant_id
         AND j.organization_id = NEW.organization_id
         AND j.kind IN ('refund', 'reversal') AND j.status IN ('requested', 'applied')
    ), 0) - COALESCE((
      SELECT SUM((e.value ->> 'amount')::numeric(15, 2))
        FROM public.ledger_adjustments j
        CROSS JOIN LATERAL jsonb_array_elements(
          CASE WHEN jsonb_typeof(j.unwind_plan) = 'array' THEN j.unwind_plan ELSE '[]'::jsonb END
        ) AS e(value)
       WHERE j.settlement_id = v_settlement_id AND j.tenant_id = NEW.tenant_id
         AND j.organization_id = NEW.organization_id
         AND j.kind IN ('refund', 'reversal') AND j.status = 'requested'
    ), 0);
    IF v_used > v_amount THEN
      RAISE EXCEPTION 'settlement headroom exceeded' USING ERRCODE = '23514';
    END IF;
  END IF;

  IF v_obligation_id IS NOT NULL THEN
    SELECT i.total_amount, COALESCE(i.amount_paid, 0), i.currency
      INTO v_total, v_legacy, v_currency
      FROM public.invoices i
     WHERE i.id = v_obligation_id AND i.tenant_id = NEW.tenant_id;
    IF v_currency IS DISTINCT FROM NEW.currency THEN
      RAISE EXCEPTION 'ledger currency differs from the obligation currency' USING ERRCODE = '23514';
    END IF;
    v_used := v_legacy
      + COALESCE((
          SELECT SUM(CASE WHEN a.kind = 'allocate' THEN a.amount ELSE -a.amount END)
            FROM public.ledger_allocations a
           WHERE a.obligation_id = v_obligation_id AND a.tenant_id = NEW.tenant_id
             AND a.organization_id = NEW.organization_id), 0)
      + COALESCE((
          SELECT SUM(j.amount) FROM public.ledger_adjustments j
           WHERE j.obligation_id = v_obligation_id AND j.tenant_id = NEW.tenant_id
             AND j.organization_id = NEW.organization_id
             AND j.kind IN ('credit', 'waiver') AND j.status IN ('requested', 'applied')), 0)
      + COALESCE((
          SELECT SUM(w.amount) FROM public.finance_waivers w
           WHERE w.invoice_id = v_obligation_id AND w.tenant_id = NEW.tenant_id
             AND w.organization_id = NEW.organization_id
             AND w.status IN ('requested', 'applied')), 0);
    IF v_used > v_total THEN
      RAISE EXCEPTION 'obligation headroom exceeded' USING ERRCODE = '23514';
    END IF;
  END IF;
  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS trg_ledger_allocations_headroom ON public.ledger_allocations;
CREATE CONSTRAINT TRIGGER trg_ledger_allocations_headroom
  AFTER INSERT ON public.ledger_allocations
  DEFERRABLE INITIALLY DEFERRED
  FOR EACH ROW EXECUTE FUNCTION public.ledger_assert_headroom();

DROP TRIGGER IF EXISTS trg_ledger_adjustments_headroom ON public.ledger_adjustments;
CREATE CONSTRAINT TRIGGER trg_ledger_adjustments_headroom
  AFTER INSERT OR UPDATE ON public.ledger_adjustments
  DEFERRABLE INITIALLY DEFERRED
  FOR EACH ROW EXECUTE FUNCTION public.ledger_assert_headroom();

REVOKE ALL ON FUNCTION public.ledger_allocations_append_only() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.ledger_adjustments_guard_transition() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.collection_settlements_guard_transition() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.ledger_assert_headroom() FROM PUBLIC, anon, authenticated;

ALTER TABLE public.collection_settlements ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS collection_settlements_deny_direct ON public.collection_settlements;
CREATE POLICY collection_settlements_deny_direct ON public.collection_settlements
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);
REVOKE ALL ON public.collection_settlements FROM anon, authenticated;

ALTER TABLE public.ledger_adjustments ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS ledger_adjustments_deny_direct ON public.ledger_adjustments;
CREATE POLICY ledger_adjustments_deny_direct ON public.ledger_adjustments
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);
REVOKE ALL ON public.ledger_adjustments FROM anon, authenticated;

ALTER TABLE public.ledger_allocations ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS ledger_allocations_deny_direct ON public.ledger_allocations;
CREATE POLICY ledger_allocations_deny_direct ON public.ledger_allocations
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);
REVOKE ALL ON public.ledger_allocations FROM anon, authenticated;

COMMIT;

-- ===== section: provider_intents_evidence_settlements =====

-- feature-19 finance collection: FR-011/012/023/025/029 provider intents,
-- authenticated provider evidence and provider settlement facts.
--
-- provider_intents: one reservation per client intent with ZERO_OR_ONE charge
--   effect; amount, currency, account and effect_id are server-derived.
-- provider_evidence: authenticated callback evidence, replay-guarded by
--   (provider_account_ref, provider_event_id); stores only the canonical
--   digest of the raw bytes, never the payload, card data or a credential.
--   Evidence is never settlement by itself. Append-only.
-- provider_settlements: one fact per intent, only from conclusive verified
--   success evidence of the same account, amount and currency. Append-only.
-- Backend-only (service_role bypasses RLS); client roles are denied directly.
-- Reversible: drop the three tables and two functions (nothing existing is altered).
BEGIN;

CREATE TABLE IF NOT EXISTS public.provider_intents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  catalogue_operation_id varchar(120) NOT NULL CHECK (catalogue_operation_id ~ '^[a-z0-9][a-z0-9._-]{2,119}$'),
  operation_kind varchar(30) NOT NULL CHECK (operation_kind IN ('inbound_collection', 'payout', 'recurring_mandate', 'refund')),
  provider_account_ref varchar(120) NOT NULL CHECK (char_length(btrim(provider_account_ref)) >= 1),
  mode varchar(10) NOT NULL CHECK (mode IN ('sandbox', 'live')),
  invoice_id uuid NOT NULL REFERENCES public.invoices(id) ON DELETE RESTRICT,
  payer_student_id uuid NOT NULL REFERENCES public.students(id) ON DELETE RESTRICT,
  intent_id uuid NOT NULL,
  idempotency_key varchar(255) NOT NULL CHECK (idempotency_key ~ '^[A-Za-z0-9._:-]{8,255}$'),
  semantic_digest varchar(64) NOT NULL CHECK (semantic_digest ~ '^[0-9a-f]{64}$'),
  effect_id uuid NOT NULL,
  state varchar(20) NOT NULL DEFAULT 'reserved' CHECK (state IN ('reserved', 'indeterminate', 'settled', 'failed')),
  reserved_amount numeric(15, 2) NOT NULL CHECK (reserved_amount > 0),
  currency varchar(3) NOT NULL CHECK (currency ~ '^[A-Z]{3}$'),
  requested_by uuid NOT NULL,
  dispatched_at timestamptz NULL,
  provider_reference varchar(200) NULL,
  evidence_conflict varchar(40) NULL CHECK (evidence_conflict IS NULL OR evidence_conflict IN (
    'contradictory_evidence', 'wrong_account_evidence', 'amount_or_currency_mismatch', 'late_success_after_failure')),
  version integer NOT NULL DEFAULT 1 CHECK (version >= 1),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT uq_provider_intents_intent UNIQUE (tenant_id, intent_id),
  CONSTRAINT uq_provider_intents_effect UNIQUE (tenant_id, effect_id),
  CONSTRAINT uq_provider_intents_idempotency_key UNIQUE (tenant_id, idempotency_key),
  CONSTRAINT uq_provider_intents_provider_reference UNIQUE (provider_account_ref, provider_reference),
  CONSTRAINT uq_provider_intents_scope UNIQUE (id, tenant_id, organization_id),
  -- An intent past `reserved` has been dispatched exactly once (write-ahead claim).
  CONSTRAINT provider_intents_dispatch_shape CHECK (
    state = 'reserved' AND dispatched_at IS NULL
    OR state <> 'reserved'
  )
);

CREATE INDEX IF NOT EXISTS idx_provider_intents_obligation
  ON public.provider_intents (tenant_id, organization_id, invoice_id, state);

CREATE TABLE IF NOT EXISTS public.provider_evidence (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  catalogue_operation_id varchar(120) NOT NULL,
  provider_account_ref varchar(120) NOT NULL,
  reported_account_ref varchar(120) NOT NULL,
  provider_event_id varchar(200) NOT NULL CHECK (char_length(provider_event_id) >= 1),
  provider_intent_id uuid NULL,
  canonical_digest varchar(64) NOT NULL CHECK (canonical_digest ~ '^[0-9a-f]{64}$'),
  verification varchar(30) NOT NULL CHECK (verification IN ('verified', 'account_mismatch', 'amount_mismatch', 'unmatched_intent')),
  kind varchar(20) NOT NULL CHECK (kind IN ('succeeded', 'failed', 'pending')),
  reported_amount numeric(15, 2) NULL CHECK (reported_amount IS NULL OR reported_amount >= 0),
  reported_currency varchar(3) NULL CHECK (reported_currency IS NULL OR reported_currency ~ '^[A-Z]{3}$'),
  received_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT uq_provider_evidence_event UNIQUE (provider_account_ref, provider_event_id),
  CONSTRAINT uq_provider_evidence_scope UNIQUE (id, tenant_id, organization_id),
  CONSTRAINT fk_provider_evidence_intent_scope FOREIGN KEY (provider_intent_id, tenant_id, organization_id)
    REFERENCES public.provider_intents (id, tenant_id, organization_id) ON DELETE RESTRICT
);

CREATE INDEX IF NOT EXISTS idx_provider_evidence_intent
  ON public.provider_evidence (tenant_id, organization_id, provider_intent_id, kind);

CREATE TABLE IF NOT EXISTS public.provider_settlements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  provider_intent_id uuid NOT NULL,
  provider_account_ref varchar(120) NOT NULL,
  amount numeric(15, 2) NOT NULL CHECK (amount > 0),
  currency varchar(3) NOT NULL CHECK (currency ~ '^[A-Z]{3}$'),
  evidence_id uuid NOT NULL,
  recognized_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT uq_provider_settlements_intent UNIQUE (tenant_id, provider_intent_id),
  CONSTRAINT uq_provider_settlements_evidence UNIQUE (evidence_id),
  CONSTRAINT fk_provider_settlements_intent_scope FOREIGN KEY (provider_intent_id, tenant_id, organization_id)
    REFERENCES public.provider_intents (id, tenant_id, organization_id) ON DELETE RESTRICT,
  CONSTRAINT fk_provider_settlements_evidence_scope FOREIGN KEY (evidence_id, tenant_id, organization_id)
    REFERENCES public.provider_evidence (id, tenant_id, organization_id) ON DELETE RESTRICT
);

CREATE INDEX IF NOT EXISTS idx_provider_settlements_scope
  ON public.provider_settlements (tenant_id, organization_id);

-- A settlement fact requires conclusive evidence: verified, succeeded, linked
-- to the same intent, same account, exact reserved amount and currency.
CREATE OR REPLACE FUNCTION public.provider_settlements_require_conclusive_evidence()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
DECLARE
  ev public.provider_evidence%ROWTYPE;
  pi public.provider_intents%ROWTYPE;
BEGIN
  SELECT * INTO ev FROM public.provider_evidence WHERE id = NEW.evidence_id;
  SELECT * INTO pi FROM public.provider_intents WHERE id = NEW.provider_intent_id;
  IF ev.id IS NULL OR pi.id IS NULL
     OR ev.verification <> 'verified' OR ev.kind <> 'succeeded'
     OR ev.provider_intent_id IS DISTINCT FROM pi.id
     OR ev.provider_account_ref <> pi.provider_account_ref
     OR NEW.provider_account_ref <> pi.provider_account_ref
     OR ev.reported_currency IS DISTINCT FROM pi.currency
     OR NEW.currency <> pi.currency
     OR ev.reported_amount IS DISTINCT FROM pi.reserved_amount
     OR NEW.amount <> pi.reserved_amount THEN
    RAISE EXCEPTION 'provider settlement requires conclusive account-bound evidence'
      USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_provider_settlements_conclusive ON public.provider_settlements;
CREATE TRIGGER trg_provider_settlements_conclusive
  BEFORE INSERT ON public.provider_settlements
  FOR EACH ROW EXECUTE FUNCTION public.provider_settlements_require_conclusive_evidence();

-- Evidence and settlement facts are append-only, for every role.
CREATE OR REPLACE FUNCTION public.provider_facts_append_only()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  RAISE EXCEPTION 'provider evidence and settlement facts are append-only'
    USING ERRCODE = '42501';
END;
$$;

DROP TRIGGER IF EXISTS trg_provider_evidence_append_only ON public.provider_evidence;
CREATE TRIGGER trg_provider_evidence_append_only
  BEFORE UPDATE OR DELETE ON public.provider_evidence
  FOR EACH ROW EXECUTE FUNCTION public.provider_facts_append_only();

DROP TRIGGER IF EXISTS trg_provider_settlements_append_only ON public.provider_settlements;
CREATE TRIGGER trg_provider_settlements_append_only
  BEFORE UPDATE OR DELETE ON public.provider_settlements
  FOR EACH ROW EXECUTE FUNCTION public.provider_facts_append_only();

REVOKE ALL ON FUNCTION public.provider_settlements_require_conclusive_evidence() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.provider_facts_append_only() FROM PUBLIC, anon, authenticated;

ALTER TABLE public.provider_intents ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS provider_intents_deny_direct ON public.provider_intents;
CREATE POLICY provider_intents_deny_direct ON public.provider_intents
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);
REVOKE ALL ON public.provider_intents FROM anon, authenticated;

ALTER TABLE public.provider_evidence ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS provider_evidence_deny_direct ON public.provider_evidence;
CREATE POLICY provider_evidence_deny_direct ON public.provider_evidence
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);
REVOKE ALL ON public.provider_evidence FROM anon, authenticated;

ALTER TABLE public.provider_settlements ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS provider_settlements_deny_direct ON public.provider_settlements;
CREATE POLICY provider_settlements_deny_direct ON public.provider_settlements
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);
REVOKE ALL ON public.provider_settlements FROM anon, authenticated;

COMMIT;
