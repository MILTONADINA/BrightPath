-- Target file: supabase/migrations/20261112073158_29_payroll_core.sql
--
-- BP-PAYROLL core persistence (feature 29: FR-005, FR-007, FR-009, FR-010,
-- FR-016, FR-023, FR-027). Replaces the process-local PayrollSandboxStore Map.
--
-- * Every table carries tenant_id and the ADR-006 leaf organization_id, with
--   composite same-scope foreign keys. payroll_rule_sets.organization_id is
--   NULL only for a tenant-wide rule set; the backend matches it with an
--   explicit IS NULL predicate and never reads NULL as a wildcard.
-- * Every fact table is append-only: a BEFORE UPDATE OR DELETE trigger raises.
--   payroll_runs is the aggregate root: DELETE raises, and UPDATE may change
--   only status (forward transitions), revision (+1, run-level compare-and-set),
--   initiation_intent_id (NULL -> value once) and updated_at.
-- * Money is numeric(20,4) plus the exact decimal text the digest was computed
--   over (amount_text); a CHECK binds the two. No float column exists.
-- * Payee accounts, bank-export bytes and payslip documents are stored sealed
--   (AES-256-GCM through the backend EncryptionService, prefix enc:v1:).
-- * Backend-only: the backend connects as service_role (bypasses RLS) and
--   predicates tenant_id and organization_id on every query. Client roles are
--   denied by a static deny-direct policy on every table.
-- * Reversible: see the DOWN block at the end (expand/contract step 1).
BEGIN;

-- ---------------------------------------------------------------------------
-- Shared trigger functions (static; no dynamic SQL)
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.payroll_core_append_only()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  RAISE EXCEPTION '% rows are append-only', TG_TABLE_NAME
    USING ERRCODE = 'insufficient_privilege';
END;
$$;

CREATE OR REPLACE FUNCTION public.payroll_runs_guard()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'payroll_runs rows are never deleted'
      USING ERRCODE = 'insufficient_privilege';
  END IF;
  IF NEW.id IS DISTINCT FROM OLD.id
     OR NEW.tenant_id IS DISTINCT FROM OLD.tenant_id
     OR NEW.organization_id IS DISTINCT FROM OLD.organization_id
     OR NEW.seq IS DISTINCT FROM OLD.seq
     OR NEW.period_start IS DISTINCT FROM OLD.period_start
     OR NEW.period_end IS DISTINCT FROM OLD.period_end
     OR NEW.version IS DISTINCT FROM OLD.version
     OR NEW.parent_run_id IS DISTINCT FROM OLD.parent_run_id
     OR NEW.country_code IS DISTINCT FROM OLD.country_code
     OR NEW.currency IS DISTINCT FROM OLD.currency
     OR NEW.currency_set IS DISTINCT FROM OLD.currency_set
     OR NEW.preparer_id IS DISTINCT FROM OLD.preparer_id
     OR NEW.separation_required IS DISTINCT FROM OLD.separation_required
     OR NEW.rule_set_id IS DISTINCT FROM OLD.rule_set_id
     OR NEW.cohort_digest IS DISTINCT FROM OLD.cohort_digest
     OR NEW.snapshot_digest IS DISTINCT FROM OLD.snapshot_digest
     OR NEW.member_count IS DISTINCT FROM OLD.member_count
     OR NEW.created_at IS DISTINCT FROM OLD.created_at THEN
    RAISE EXCEPTION 'payroll_runs frozen columns are immutable'
      USING ERRCODE = 'insufficient_privilege';
  END IF;
  IF NEW.revision <> OLD.revision + 1 THEN
    RAISE EXCEPTION 'payroll_runs revision must advance by exactly one'
      USING ERRCODE = 'serialization_failure';
  END IF;
  IF OLD.initiation_intent_id IS NOT NULL
     AND NEW.initiation_intent_id IS DISTINCT FROM OLD.initiation_intent_id THEN
    RAISE EXCEPTION 'payroll_runs initiation intent is set once'
      USING ERRCODE = 'insufficient_privilege';
  END IF;
  IF NEW.status <> OLD.status AND NOT (
       (OLD.status = 'DRAFT' AND NEW.status = 'FROZEN')
    OR (OLD.status = 'FROZEN' AND NEW.status = 'CALCULATED')
    OR (OLD.status = 'CALCULATED' AND NEW.status = 'APPROVED')
    OR (OLD.status = 'APPROVED' AND NEW.status = 'EXPORTED')
    OR (OLD.status <> 'CLOSED' AND NEW.status = 'CLOSED')
  ) THEN
    RAISE EXCEPTION 'payroll_runs status transition % -> % is not allowed', OLD.status, NEW.status
      USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END;
$$;

-- An approval's preparer and separation flag must be the run's own (FR-001).
CREATE OR REPLACE FUNCTION public.payroll_approvals_bind_run()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  run_preparer text;
  run_separation boolean;
BEGIN
  SELECT r.preparer_id, r.separation_required
    INTO run_preparer, run_separation
    FROM public.payroll_runs r
   WHERE r.tenant_id = NEW.tenant_id
     AND r.organization_id = NEW.organization_id
     AND r.id = NEW.run_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'payroll approval references no run in its scope'
      USING ERRCODE = 'foreign_key_violation';
  END IF;
  IF NEW.preparer_id IS DISTINCT FROM run_preparer
     OR NEW.separation_required IS DISTINCT FROM run_separation THEN
    RAISE EXCEPTION 'payroll approval must bind the run preparer and policy'
      USING ERRCODE = 'check_violation';
  END IF;
  IF run_separation AND NEW.approver_id = run_preparer THEN
    RAISE EXCEPTION 'payroll self-approval is forbidden by the run policy'
      USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END;
$$;

-- ---------------------------------------------------------------------------
-- payroll_rule_sets
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.payroll_rule_sets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id),
  organization_id uuid NULL,
  country_code char(2) NOT NULL CHECK (country_code ~ '^[A-Z]{2}$'),
  currency char(3) NOT NULL CHECK (currency ~ '^[A-Z]{3}$'),
  version text NOT NULL CHECK (char_length(btrim(version)) BETWEEN 1 AND 128),
  effective_from date NOT NULL,
  effective_to date NULL,
  provenance_ref text NULL,
  rounding_policy text NULL,
  status text NOT NULL CHECK (status IN ('APPROVED', 'DRAFT', 'RETIRED')),
  document jsonb NOT NULL,
  content_digest text NOT NULL CHECK (content_digest ~ '^sha256:[0-9a-f]{64}$'),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT payroll_rule_sets_window CHECK (effective_to IS NULL OR effective_to >= effective_from),
  CONSTRAINT payroll_rule_sets_tenant_id_key UNIQUE (tenant_id, id),
  CONSTRAINT payroll_rule_sets_org_fk FOREIGN KEY (tenant_id, organization_id)
    REFERENCES public.organizations(tenant_id, id)
);

CREATE UNIQUE INDEX IF NOT EXISTS payroll_rule_sets_school_version_key
  ON public.payroll_rule_sets (tenant_id, organization_id, country_code, version)
  WHERE organization_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS payroll_rule_sets_tenant_wide_version_key
  ON public.payroll_rule_sets (tenant_id, country_code, version)
  WHERE organization_id IS NULL;

-- ---------------------------------------------------------------------------
-- payroll_runs (aggregate root; guarded, never deleted)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.payroll_runs (
  id uuid PRIMARY KEY,
  tenant_id uuid NOT NULL REFERENCES public.tenants(id),
  organization_id uuid NOT NULL,
  seq bigint GENERATED ALWAYS AS IDENTITY,
  period_start date NOT NULL,
  period_end date NOT NULL,
  version integer NOT NULL CHECK (version >= 1),
  parent_run_id uuid NULL,
  status text NOT NULL CHECK (status IN ('DRAFT', 'FROZEN', 'CALCULATED', 'APPROVED', 'EXPORTED', 'CLOSED')),
  country_code char(2) NOT NULL CHECK (country_code ~ '^[A-Z]{2}$'),
  currency char(3) NOT NULL CHECK (currency ~ '^[A-Z]{3}$'),
  currency_set char(3)[] NOT NULL CHECK (cardinality(currency_set) >= 1),
  preparer_id text NOT NULL CHECK (char_length(btrim(preparer_id)) BETWEEN 1 AND 128),
  separation_required boolean NOT NULL,
  rule_set_id uuid NOT NULL,
  cohort_digest text NOT NULL CHECK (cohort_digest ~ '^sha256:[0-9a-f]{64}$'),
  snapshot_digest text NOT NULL CHECK (snapshot_digest ~ '^sha256:[0-9a-f]{64}$'),
  member_count integer NOT NULL CHECK (member_count BETWEEN 1 AND 5000),
  initiation_intent_id text NULL CHECK (initiation_intent_id IS NULL OR char_length(initiation_intent_id) BETWEEN 1 AND 128),
  revision integer NOT NULL DEFAULT 0 CHECK (revision >= 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT payroll_runs_period CHECK (period_end >= period_start),
  CONSTRAINT payroll_runs_seq_key UNIQUE (seq),
  CONSTRAINT payroll_runs_scope_key UNIQUE (tenant_id, organization_id, id),
  CONSTRAINT payroll_runs_period_version_key UNIQUE (tenant_id, organization_id, period_start, period_end, version),
  CONSTRAINT payroll_runs_org_fk FOREIGN KEY (tenant_id, organization_id)
    REFERENCES public.organizations(tenant_id, id),
  CONSTRAINT payroll_runs_parent_fk FOREIGN KEY (tenant_id, organization_id, parent_run_id)
    REFERENCES public.payroll_runs(tenant_id, organization_id, id),
  CONSTRAINT payroll_runs_rule_set_fk FOREIGN KEY (tenant_id, rule_set_id)
    REFERENCES public.payroll_rule_sets(tenant_id, id)
);

-- One linked successor per superseded version; one batch intent per tenant.
CREATE UNIQUE INDEX IF NOT EXISTS payroll_runs_one_successor_key
  ON public.payroll_runs (tenant_id, organization_id, parent_run_id)
  WHERE parent_run_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS payroll_runs_initiation_intent_key
  ON public.payroll_runs (tenant_id, initiation_intent_id)
  WHERE initiation_intent_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS payroll_runs_scope_seq_idx
  ON public.payroll_runs (tenant_id, organization_id, seq DESC);

-- ---------------------------------------------------------------------------
-- payroll_run_grants (sandbox per-run grants, append-only)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.payroll_run_grants (
  tenant_id uuid NOT NULL,
  organization_id uuid NOT NULL,
  run_id uuid NOT NULL,
  principal_id text NOT NULL CHECK (char_length(btrim(principal_id)) BETWEEN 1 AND 128),
  capability text NOT NULL CHECK (capability IN (
    'payroll.prepare', 'payroll.approve', 'payroll.export', 'payroll.payment.initiate',
    'payroll.reconcile', 'payroll.recovery', 'payroll.aggregate.read', 'payroll.payslip.read-own')),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id, organization_id, run_id, principal_id, capability),
  CONSTRAINT payroll_run_grants_run_fk FOREIGN KEY (tenant_id, organization_id, run_id)
    REFERENCES public.payroll_runs(tenant_id, organization_id, id)
);

-- ---------------------------------------------------------------------------
-- payroll_payee_accounts (protected bank details, sealed; FR-027)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.payroll_payee_accounts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id),
  organization_id uuid NOT NULL,
  employee_id text NOT NULL CHECK (char_length(btrim(employee_id)) BETWEEN 1 AND 128),
  encrypted_account text NOT NULL CHECK (encrypted_account LIKE 'enc:v1:%'),
  verified_at timestamptz NULL,
  effective_from date NOT NULL,
  effective_to date NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT payroll_payee_accounts_window CHECK (effective_to IS NULL OR effective_to >= effective_from),
  CONSTRAINT payroll_payee_accounts_scope_key UNIQUE (tenant_id, organization_id, id),
  CONSTRAINT payroll_payee_accounts_org_fk FOREIGN KEY (tenant_id, organization_id)
    REFERENCES public.organizations(tenant_id, id)
);

-- ---------------------------------------------------------------------------
-- payroll_cohort_members + payroll_cohort_inputs (frozen source snapshot; FR-005)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.payroll_cohort_members (
  tenant_id uuid NOT NULL,
  organization_id uuid NOT NULL,
  run_id uuid NOT NULL,
  employee_id text NOT NULL CHECK (char_length(btrim(employee_id)) BETWEEN 1 AND 128),
  input_ordinal integer NOT NULL CHECK (input_ordinal >= 0),
  employment_version_id text NOT NULL CHECK (char_length(employment_version_id) BETWEEN 1 AND 128),
  compensation_version_id text NOT NULL CHECK (char_length(compensation_version_id) BETWEEN 1 AND 128),
  payee_account_id uuid NOT NULL,
  inputs_digest text NOT NULL CHECK (char_length(inputs_digest) BETWEEN 1 AND 256),
  user_id text NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id, organization_id, run_id, employee_id),
  CONSTRAINT payroll_cohort_members_ordinal_key UNIQUE (tenant_id, organization_id, run_id, input_ordinal),
  CONSTRAINT payroll_cohort_members_run_fk FOREIGN KEY (tenant_id, organization_id, run_id)
    REFERENCES public.payroll_runs(tenant_id, organization_id, id),
  CONSTRAINT payroll_cohort_members_payee_fk FOREIGN KEY (tenant_id, organization_id, payee_account_id)
    REFERENCES public.payroll_payee_accounts(tenant_id, organization_id, id)
);

CREATE INDEX IF NOT EXISTS payroll_cohort_members_user_idx
  ON public.payroll_cohort_members (tenant_id, organization_id, user_id);

-- Inputs are retained exactly as frozen (FR-013/FR-014: nothing coerced). The
-- raw JSON value (string, or a bypassing number that the calculation refuses)
-- is kept so the cohort digest is reproducible; SQL NULL means absent. The
-- numeric value is present only when the raw value is an exact decimal string
-- of at most four places.
CREATE TABLE IF NOT EXISTS public.payroll_cohort_inputs (
  tenant_id uuid NOT NULL,
  organization_id uuid NOT NULL,
  run_id uuid NOT NULL,
  employee_id text NOT NULL,
  ordinal integer NOT NULL CHECK (ordinal >= 0),
  input_kind text NOT NULL CHECK (input_kind IN ('BASE', 'ADJUSTMENT')),
  input_ref text NULL,
  amount numeric(20, 4) NULL,
  amount_raw jsonb NULL CHECK (amount_raw IS NULL OR jsonb_typeof(amount_raw) IN ('string', 'number')),
  currency_raw jsonb NULL CHECK (currency_raw IS NULL OR jsonb_typeof(currency_raw) IN ('string', 'number')),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id, organization_id, run_id, employee_id, ordinal),
  CONSTRAINT payroll_cohort_inputs_base_first CHECK ((ordinal = 0) = (input_kind = 'BASE')),
  CONSTRAINT payroll_cohort_inputs_exact CHECK (
    amount IS NULL OR CASE
      WHEN jsonb_typeof(amount_raw) = 'string'
           AND (amount_raw #>> '{}') ~ '^-?(0|[1-9][0-9]{0,15})(\.[0-9]{1,4})?$'
        THEN amount = (amount_raw #>> '{}')::numeric
      ELSE false
    END
  ),
  CONSTRAINT payroll_cohort_inputs_member_fk FOREIGN KEY (tenant_id, organization_id, run_id, employee_id)
    REFERENCES public.payroll_cohort_members(tenant_id, organization_id, run_id, employee_id)
);

-- ---------------------------------------------------------------------------
-- payroll_calculations + payroll_lines (content-addressed result; FR-010)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.payroll_calculations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  organization_id uuid NOT NULL,
  run_id uuid NOT NULL,
  version integer NOT NULL CHECK (version >= 1),
  content_digest text NOT NULL CHECK (content_digest ~ '^sha256:[0-9a-f]{64}$'),
  cohort_digest text NOT NULL,
  cohort_version integer NULL,
  rule_set_id uuid NOT NULL,
  rule_set_ref text NOT NULL,
  provenance_ref text NOT NULL,
  currency char(3) NOT NULL CHECK (currency ~ '^[A-Z]{3}$'),
  minor_units integer NOT NULL CHECK (minor_units BETWEEN 0 AND 4),
  rounding_mode text NOT NULL CHECK (rounding_mode IN ('HALF_UP', 'HALF_EVEN')),
  effective_from date NOT NULL,
  effective_to date NULL,
  created_by text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT payroll_calculations_scope_key UNIQUE (tenant_id, organization_id, id),
  CONSTRAINT payroll_calculations_version_key UNIQUE (tenant_id, organization_id, run_id, version),
  CONSTRAINT payroll_calculations_digest_key UNIQUE (tenant_id, organization_id, run_id, content_digest),
  CONSTRAINT payroll_calculations_run_fk FOREIGN KEY (tenant_id, organization_id, run_id)
    REFERENCES public.payroll_runs(tenant_id, organization_id, id),
  CONSTRAINT payroll_calculations_rule_set_fk FOREIGN KEY (tenant_id, rule_set_id)
    REFERENCES public.payroll_rule_sets(tenant_id, id)
);

CREATE TABLE IF NOT EXISTS public.payroll_lines (
  tenant_id uuid NOT NULL,
  organization_id uuid NOT NULL,
  calculation_id uuid NOT NULL,
  ordinal integer NOT NULL CHECK (ordinal >= 0),
  employee_id text NOT NULL,
  kind text NOT NULL CHECK (kind IN ('EARNING', 'DEDUCTION', 'TAX', 'EMPLOYER_CONTRIBUTION', 'NET')),
  amount numeric(20, 4) NOT NULL,
  amount_text text NOT NULL,
  currency char(3) NOT NULL CHECK (currency ~ '^[A-Z]{3}$'),
  rule_id text NULL,
  source_ref text NOT NULL,
  PRIMARY KEY (tenant_id, organization_id, calculation_id, ordinal),
  CONSTRAINT payroll_lines_exact CHECK (
    CASE
      WHEN amount_text ~ '^-?(0|[1-9][0-9]{0,15})(\.[0-9]{1,4})?$' THEN amount = amount_text::numeric
      ELSE false
    END
  ),
  CONSTRAINT payroll_lines_calculation_fk FOREIGN KEY (tenant_id, organization_id, calculation_id)
    REFERENCES public.payroll_calculations(tenant_id, organization_id, id)
);

CREATE INDEX IF NOT EXISTS payroll_lines_employee_idx
  ON public.payroll_lines (tenant_id, organization_id, calculation_id, employee_id);

-- ---------------------------------------------------------------------------
-- payroll_approvals + payroll_approval_invalidations (FR-001, FR-002)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.payroll_approvals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  organization_id uuid NOT NULL,
  run_id uuid NOT NULL,
  run_version integer NOT NULL CHECK (run_version >= 1),
  ordinal integer NOT NULL CHECK (ordinal >= 0),
  approver_id text NOT NULL CHECK (char_length(btrim(approver_id)) BETWEEN 1 AND 128),
  preparer_id text NOT NULL,
  separation_required boolean NOT NULL,
  cohort_digest text NOT NULL,
  calculation_digest text NOT NULL,
  status text NOT NULL DEFAULT 'APPROVED' CHECK (status = 'APPROVED'),
  approved_at timestamptz NOT NULL,
  CONSTRAINT payroll_approvals_scope_key UNIQUE (tenant_id, organization_id, id),
  CONSTRAINT payroll_approvals_binding_key UNIQUE (tenant_id, run_id, calculation_digest, approver_id),
  CONSTRAINT payroll_approvals_ordinal_key UNIQUE (tenant_id, organization_id, run_id, ordinal),
  CONSTRAINT payroll_approvals_separation CHECK (NOT separation_required OR approver_id <> preparer_id),
  CONSTRAINT payroll_approvals_run_fk FOREIGN KEY (tenant_id, organization_id, run_id)
    REFERENCES public.payroll_runs(tenant_id, organization_id, id)
);

CREATE TABLE IF NOT EXISTS public.payroll_approval_invalidations (
  tenant_id uuid NOT NULL,
  organization_id uuid NOT NULL,
  approval_id uuid NOT NULL,
  run_id uuid NOT NULL,
  reason text NOT NULL CHECK (reason IN ('SOURCE_CHANGED')),
  invalidated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id, organization_id, approval_id),
  CONSTRAINT payroll_approval_invalidations_approval_fk FOREIGN KEY (tenant_id, organization_id, approval_id)
    REFERENCES public.payroll_approvals(tenant_id, organization_id, id),
  CONSTRAINT payroll_approval_invalidations_run_fk FOREIGN KEY (tenant_id, organization_id, run_id)
    REFERENCES public.payroll_runs(tenant_id, organization_id, id)
);

-- ---------------------------------------------------------------------------
-- payroll_exports (content-addressed bank file, sealed bytes; FR-003, FR-009)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.payroll_exports (
  id uuid PRIMARY KEY,
  tenant_id uuid NOT NULL,
  organization_id uuid NOT NULL,
  run_id uuid NOT NULL,
  run_version integer NOT NULL,
  ordinal integer NOT NULL CHECK (ordinal >= 0),
  intent_id text NULL CHECK (intent_id IS NULL OR char_length(intent_id) BETWEEN 1 AND 128),
  purpose text NOT NULL CHECK (purpose = 'payroll.bank_file'),
  currency char(3) NOT NULL CHECK (currency ~ '^[A-Z]{3}$'),
  employee_count integer NOT NULL CHECK (employee_count >= 0),
  content_digest text NOT NULL CHECK (content_digest ~ '^sha256:[0-9a-f]{64}$'),
  sealed_content text NOT NULL CHECK (sealed_content LIKE 'enc:v1:%'),
  -- NestJS file capability reference; NULL until a file capability service exists (open question).
  file_ref text NULL,
  created_by text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT payroll_exports_scope_key UNIQUE (tenant_id, organization_id, id),
  CONSTRAINT payroll_exports_ordinal_key UNIQUE (tenant_id, organization_id, run_id, ordinal),
  CONSTRAINT payroll_exports_run_fk FOREIGN KEY (tenant_id, organization_id, run_id)
    REFERENCES public.payroll_runs(tenant_id, organization_id, id)
);

CREATE UNIQUE INDEX IF NOT EXISTS payroll_exports_intent_key
  ON public.payroll_exports (tenant_id, intent_id)
  WHERE intent_id IS NOT NULL;

-- ---------------------------------------------------------------------------
-- payroll_payslips (content-addressed, sealed minimum-data projection; FR-023)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.payroll_payslips (
  id uuid PRIMARY KEY,
  tenant_id uuid NOT NULL,
  organization_id uuid NOT NULL,
  seq bigint GENERATED ALWAYS AS IDENTITY,
  run_id uuid NOT NULL,
  run_version integer NOT NULL,
  employee_id text NOT NULL,
  user_id text NULL,
  intent_id text NOT NULL CHECK (char_length(intent_id) BETWEEN 1 AND 128),
  currency char(3) NOT NULL CHECK (currency ~ '^[A-Z]{3}$'),
  calculation_digest text NOT NULL,
  content_digest text NOT NULL CHECK (content_digest ~ '^sha256:[0-9a-f]{64}$'),
  sealed_document text NOT NULL CHECK (sealed_document LIKE 'enc:v1:%'),
  file_ref text NULL,
  issued_by text NOT NULL,
  issued_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT payroll_payslips_seq_key UNIQUE (seq),
  CONSTRAINT payroll_payslips_scope_key UNIQUE (tenant_id, organization_id, id),
  CONSTRAINT payroll_payslips_issue_key UNIQUE (tenant_id, run_id, employee_id, calculation_digest),
  CONSTRAINT payroll_payslips_member_fk FOREIGN KEY (tenant_id, organization_id, run_id, employee_id)
    REFERENCES public.payroll_cohort_members(tenant_id, organization_id, run_id, employee_id)
);

CREATE INDEX IF NOT EXISTS payroll_payslips_owner_idx
  ON public.payroll_payslips (tenant_id, organization_id, user_id, seq DESC);

-- ---------------------------------------------------------------------------
-- payroll_instructions + ordered fact ledger (FR-016, FR-019, FR-021)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.payroll_instructions (
  tenant_id uuid NOT NULL,
  organization_id uuid NOT NULL,
  id text NOT NULL CHECK (char_length(btrim(id)) BETWEEN 1 AND 256),
  run_id uuid NOT NULL,
  employee_id text NOT NULL,
  ordinal integer NOT NULL CHECK (ordinal >= 0),
  -- Per-instruction intent derived server-side from the run's batch intent.
  intent_id text NOT NULL CHECK (char_length(intent_id) BETWEEN 1 AND 400),
  batch_intent_id text NOT NULL,
  effect_id uuid NOT NULL,
  amount numeric(20, 4) NOT NULL CHECK (amount >= 0),
  amount_text text NOT NULL,
  currency char(3) NOT NULL CHECK (currency ~ '^[A-Z]{3}$'),
  correction_version integer NOT NULL DEFAULT 0 CHECK (correction_version >= 0),
  initial_state text NOT NULL DEFAULT 'INSTRUCTED' CHECK (initial_state = 'INSTRUCTED'),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id, organization_id, id),
  CONSTRAINT payroll_instructions_intent_key UNIQUE (tenant_id, intent_id),
  CONSTRAINT payroll_instructions_live_key UNIQUE (tenant_id, run_id, employee_id, correction_version),
  CONSTRAINT payroll_instructions_effect_key UNIQUE (tenant_id, effect_id),
  CONSTRAINT payroll_instructions_ordinal_key UNIQUE (tenant_id, organization_id, run_id, ordinal),
  CONSTRAINT payroll_instructions_exact CHECK (
    CASE
      WHEN amount_text ~ '^(0|[1-9][0-9]{0,15})(\.[0-9]{1,4})?$' THEN amount = amount_text::numeric
      ELSE false
    END
  ),
  CONSTRAINT payroll_instructions_member_fk FOREIGN KEY (tenant_id, organization_id, run_id, employee_id)
    REFERENCES public.payroll_cohort_members(tenant_id, organization_id, run_id, employee_id)
);

-- The ordered, append-only ledger every payment state is derived from.
-- A fact amount is the provider's exact text; amount is set when it parses.
CREATE TABLE IF NOT EXISTS public.payroll_instruction_facts (
  tenant_id uuid NOT NULL,
  organization_id uuid NOT NULL,
  instruction_id text NOT NULL,
  ledger_ordinal integer NOT NULL CHECK (ledger_ordinal >= 0),
  fact_id text NOT NULL CHECK (char_length(btrim(fact_id)) BETWEEN 1 AND 512),
  run_id uuid NOT NULL,
  employee_id text NOT NULL,
  kind text NOT NULL CHECK (kind IN (
    'INITIATION_ATTEMPT', 'INITIATION_LOST_RESPONSE', 'STATUS_TIMEOUT',
    'BATCH_OMITTED', 'ACCEPTANCE', 'SETTLEMENT', 'RETURN')),
  amount numeric(20, 4) NULL,
  amount_text text NOT NULL CHECK (char_length(amount_text) <= 64),
  currency text NOT NULL CHECK (char_length(currency) <= 8),
  evidence_authenticated boolean NULL,
  evidence_environment text NULL CHECK (evidence_environment IS NULL OR evidence_environment IN ('SANDBOX', 'LIVE')),
  evidence_ref text NULL,
  recorded_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id, organization_id, instruction_id, ledger_ordinal),
  CONSTRAINT payroll_instruction_facts_fact_key UNIQUE (tenant_id, organization_id, instruction_id, fact_id),
  CONSTRAINT payroll_instruction_facts_exact CHECK (
    amount IS NULL OR CASE
      WHEN amount_text ~ '^-?(0|[1-9][0-9]{0,15})(\.[0-9]{1,4})?$' THEN amount = amount_text::numeric
      ELSE false
    END
  ),
  CONSTRAINT payroll_instruction_facts_evidence CHECK (
    kind NOT IN ('ACCEPTANCE', 'SETTLEMENT', 'RETURN')
    OR (evidence_authenticated IS TRUE AND evidence_environment IS NOT NULL AND evidence_ref IS NOT NULL)
  ),
  CONSTRAINT payroll_instruction_facts_instruction_fk FOREIGN KEY (tenant_id, organization_id, instruction_id)
    REFERENCES public.payroll_instructions(tenant_id, organization_id, id)
);

-- Typed per-employee projections of SETTLEMENT and RETURN facts (US-29.5).
CREATE TABLE IF NOT EXISTS public.payroll_settlements (
  tenant_id uuid NOT NULL,
  organization_id uuid NOT NULL,
  instruction_id text NOT NULL,
  fact_id text NOT NULL,
  run_id uuid NOT NULL,
  employee_id text NOT NULL,
  amount numeric(20, 4) NULL,
  amount_text text NOT NULL,
  currency text NOT NULL,
  evidence_ref text NOT NULL,
  recorded_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id, organization_id, instruction_id, fact_id),
  CONSTRAINT payroll_settlements_fact_fk FOREIGN KEY (tenant_id, organization_id, instruction_id, fact_id)
    REFERENCES public.payroll_instruction_facts(tenant_id, organization_id, instruction_id, fact_id)
);

CREATE TABLE IF NOT EXISTS public.payroll_returns (
  tenant_id uuid NOT NULL,
  organization_id uuid NOT NULL,
  instruction_id text NOT NULL,
  fact_id text NOT NULL,
  run_id uuid NOT NULL,
  employee_id text NOT NULL,
  amount numeric(20, 4) NULL,
  amount_text text NOT NULL,
  currency text NOT NULL,
  evidence_ref text NOT NULL,
  recorded_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id, organization_id, instruction_id, fact_id),
  CONSTRAINT payroll_returns_fact_fk FOREIGN KEY (tenant_id, organization_id, instruction_id, fact_id)
    REFERENCES public.payroll_instruction_facts(tenant_id, organization_id, instruction_id, fact_id)
);

CREATE TABLE IF NOT EXISTS public.payroll_reconciliations (
  tenant_id uuid NOT NULL,
  organization_id uuid NOT NULL,
  run_id uuid NOT NULL,
  reconciliation_id text NOT NULL CHECK (char_length(btrim(reconciliation_id)) BETWEEN 1 AND 128),
  instruction_id text NOT NULL,
  outcome text NOT NULL CHECK (outcome IN ('SETTLED', 'RETURNED')),
  provider_evidence_id text NOT NULL,
  recorded_by text NOT NULL,
  recorded_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id, organization_id, run_id, reconciliation_id),
  CONSTRAINT payroll_reconciliations_fact_fk FOREIGN KEY (tenant_id, organization_id, instruction_id, reconciliation_id)
    REFERENCES public.payroll_instruction_facts(tenant_id, organization_id, instruction_id, fact_id)
);

-- ---------------------------------------------------------------------------
-- payroll_corrections + payroll_correction_approvals (FR-007, FR-008)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.payroll_corrections (
  tenant_id uuid NOT NULL,
  organization_id uuid NOT NULL,
  run_id uuid NOT NULL,
  correction_id text NOT NULL CHECK (char_length(btrim(correction_id)) BETWEEN 1 AND 128),
  ordinal integer NOT NULL CHECK (ordinal >= 0),
  version_ref text NOT NULL,
  version integer NOT NULL CHECK (version >= 2),
  parent_version_ref text NULL,
  parent_calculation_id uuid NULL,
  kind text NULL CHECK (kind IS NULL OR kind IN ('LATE_RETURN', 'RETROACTIVE_RULE', 'OFF_CYCLE')),
  approved_net numeric(20, 4) NOT NULL,
  approved_net_text text NOT NULL,
  currency char(3) NOT NULL CHECK (currency ~ '^[A-Z]{3}$'),
  headroom_remaining numeric(20, 4) NULL,
  request_digest text NULL,
  initial_status text NOT NULL CHECK (initial_status IN ('PENDING', 'APPROVED')),
  preparer_id text NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id, organization_id, run_id, correction_id),
  CONSTRAINT payroll_corrections_ordinal_key UNIQUE (tenant_id, organization_id, run_id, ordinal),
  CONSTRAINT payroll_corrections_exact CHECK (
    CASE
      WHEN approved_net_text ~ '^-?(0|[1-9][0-9]{0,15})(\.[0-9]{1,4})?$' THEN approved_net = approved_net_text::numeric
      ELSE false
    END
  ),
  CONSTRAINT payroll_corrections_run_fk FOREIGN KEY (tenant_id, organization_id, run_id)
    REFERENCES public.payroll_runs(tenant_id, organization_id, id),
  CONSTRAINT payroll_corrections_calculation_fk FOREIGN KEY (tenant_id, organization_id, parent_calculation_id)
    REFERENCES public.payroll_calculations(tenant_id, organization_id, id)
);

CREATE TABLE IF NOT EXISTS public.payroll_correction_approvals (
  tenant_id uuid NOT NULL,
  organization_id uuid NOT NULL,
  run_id uuid NOT NULL,
  correction_id text NOT NULL,
  approver_id text NOT NULL CHECK (char_length(btrim(approver_id)) BETWEEN 1 AND 128),
  approved_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id, organization_id, run_id, correction_id),
  CONSTRAINT payroll_correction_approvals_correction_fk FOREIGN KEY (tenant_id, organization_id, run_id, correction_id)
    REFERENCES public.payroll_corrections(tenant_id, organization_id, run_id, correction_id)
);

-- ---------------------------------------------------------------------------
-- Triggers (static, one statement per table)
-- ---------------------------------------------------------------------------
DROP TRIGGER IF EXISTS payroll_runs_guard_trg ON public.payroll_runs;
CREATE TRIGGER payroll_runs_guard_trg
  BEFORE UPDATE OR DELETE ON public.payroll_runs
  FOR EACH ROW EXECUTE FUNCTION public.payroll_runs_guard();

DROP TRIGGER IF EXISTS payroll_approvals_bind_run_trg ON public.payroll_approvals;
CREATE TRIGGER payroll_approvals_bind_run_trg
  BEFORE INSERT ON public.payroll_approvals
  FOR EACH ROW EXECUTE FUNCTION public.payroll_approvals_bind_run();

DROP TRIGGER IF EXISTS payroll_rule_sets_append_only ON public.payroll_rule_sets;
CREATE TRIGGER payroll_rule_sets_append_only
  BEFORE UPDATE OR DELETE ON public.payroll_rule_sets
  FOR EACH ROW EXECUTE FUNCTION public.payroll_core_append_only();

DROP TRIGGER IF EXISTS payroll_run_grants_append_only ON public.payroll_run_grants;
CREATE TRIGGER payroll_run_grants_append_only
  BEFORE UPDATE OR DELETE ON public.payroll_run_grants
  FOR EACH ROW EXECUTE FUNCTION public.payroll_core_append_only();

DROP TRIGGER IF EXISTS payroll_payee_accounts_append_only ON public.payroll_payee_accounts;
CREATE TRIGGER payroll_payee_accounts_append_only
  BEFORE UPDATE OR DELETE ON public.payroll_payee_accounts
  FOR EACH ROW EXECUTE FUNCTION public.payroll_core_append_only();

DROP TRIGGER IF EXISTS payroll_cohort_members_append_only ON public.payroll_cohort_members;
CREATE TRIGGER payroll_cohort_members_append_only
  BEFORE UPDATE OR DELETE ON public.payroll_cohort_members
  FOR EACH ROW EXECUTE FUNCTION public.payroll_core_append_only();

DROP TRIGGER IF EXISTS payroll_cohort_inputs_append_only ON public.payroll_cohort_inputs;
CREATE TRIGGER payroll_cohort_inputs_append_only
  BEFORE UPDATE OR DELETE ON public.payroll_cohort_inputs
  FOR EACH ROW EXECUTE FUNCTION public.payroll_core_append_only();

DROP TRIGGER IF EXISTS payroll_calculations_append_only ON public.payroll_calculations;
CREATE TRIGGER payroll_calculations_append_only
  BEFORE UPDATE OR DELETE ON public.payroll_calculations
  FOR EACH ROW EXECUTE FUNCTION public.payroll_core_append_only();

DROP TRIGGER IF EXISTS payroll_lines_append_only ON public.payroll_lines;
CREATE TRIGGER payroll_lines_append_only
  BEFORE UPDATE OR DELETE ON public.payroll_lines
  FOR EACH ROW EXECUTE FUNCTION public.payroll_core_append_only();

DROP TRIGGER IF EXISTS payroll_approvals_append_only ON public.payroll_approvals;
CREATE TRIGGER payroll_approvals_append_only
  BEFORE UPDATE OR DELETE ON public.payroll_approvals
  FOR EACH ROW EXECUTE FUNCTION public.payroll_core_append_only();

DROP TRIGGER IF EXISTS payroll_approval_invalidations_append_only ON public.payroll_approval_invalidations;
CREATE TRIGGER payroll_approval_invalidations_append_only
  BEFORE UPDATE OR DELETE ON public.payroll_approval_invalidations
  FOR EACH ROW EXECUTE FUNCTION public.payroll_core_append_only();

DROP TRIGGER IF EXISTS payroll_exports_append_only ON public.payroll_exports;
CREATE TRIGGER payroll_exports_append_only
  BEFORE UPDATE OR DELETE ON public.payroll_exports
  FOR EACH ROW EXECUTE FUNCTION public.payroll_core_append_only();

DROP TRIGGER IF EXISTS payroll_payslips_append_only ON public.payroll_payslips;
CREATE TRIGGER payroll_payslips_append_only
  BEFORE UPDATE OR DELETE ON public.payroll_payslips
  FOR EACH ROW EXECUTE FUNCTION public.payroll_core_append_only();

DROP TRIGGER IF EXISTS payroll_instructions_append_only ON public.payroll_instructions;
CREATE TRIGGER payroll_instructions_append_only
  BEFORE UPDATE OR DELETE ON public.payroll_instructions
  FOR EACH ROW EXECUTE FUNCTION public.payroll_core_append_only();

DROP TRIGGER IF EXISTS payroll_instruction_facts_append_only ON public.payroll_instruction_facts;
CREATE TRIGGER payroll_instruction_facts_append_only
  BEFORE UPDATE OR DELETE ON public.payroll_instruction_facts
  FOR EACH ROW EXECUTE FUNCTION public.payroll_core_append_only();

DROP TRIGGER IF EXISTS payroll_settlements_append_only ON public.payroll_settlements;
CREATE TRIGGER payroll_settlements_append_only
  BEFORE UPDATE OR DELETE ON public.payroll_settlements
  FOR EACH ROW EXECUTE FUNCTION public.payroll_core_append_only();

DROP TRIGGER IF EXISTS payroll_returns_append_only ON public.payroll_returns;
CREATE TRIGGER payroll_returns_append_only
  BEFORE UPDATE OR DELETE ON public.payroll_returns
  FOR EACH ROW EXECUTE FUNCTION public.payroll_core_append_only();

DROP TRIGGER IF EXISTS payroll_reconciliations_append_only ON public.payroll_reconciliations;
CREATE TRIGGER payroll_reconciliations_append_only
  BEFORE UPDATE OR DELETE ON public.payroll_reconciliations
  FOR EACH ROW EXECUTE FUNCTION public.payroll_core_append_only();

DROP TRIGGER IF EXISTS payroll_corrections_append_only ON public.payroll_corrections;
CREATE TRIGGER payroll_corrections_append_only
  BEFORE UPDATE OR DELETE ON public.payroll_corrections
  FOR EACH ROW EXECUTE FUNCTION public.payroll_core_append_only();

DROP TRIGGER IF EXISTS payroll_correction_approvals_append_only ON public.payroll_correction_approvals;
CREATE TRIGGER payroll_correction_approvals_append_only
  BEFORE UPDATE OR DELETE ON public.payroll_correction_approvals
  FOR EACH ROW EXECUTE FUNCTION public.payroll_core_append_only();

-- ---------------------------------------------------------------------------
-- RLS: static ENABLE + deny-direct per table (backend-only data class)
-- ---------------------------------------------------------------------------
ALTER TABLE public.payroll_rule_sets ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS payroll_rule_sets_deny_direct ON public.payroll_rule_sets;
CREATE POLICY payroll_rule_sets_deny_direct ON public.payroll_rule_sets
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
REVOKE ALL ON public.payroll_rule_sets FROM anon, authenticated;

ALTER TABLE public.payroll_runs ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS payroll_runs_deny_direct ON public.payroll_runs;
CREATE POLICY payroll_runs_deny_direct ON public.payroll_runs
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
REVOKE ALL ON public.payroll_runs FROM anon, authenticated;

ALTER TABLE public.payroll_run_grants ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS payroll_run_grants_deny_direct ON public.payroll_run_grants;
CREATE POLICY payroll_run_grants_deny_direct ON public.payroll_run_grants
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
REVOKE ALL ON public.payroll_run_grants FROM anon, authenticated;

ALTER TABLE public.payroll_payee_accounts ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS payroll_payee_accounts_deny_direct ON public.payroll_payee_accounts;
CREATE POLICY payroll_payee_accounts_deny_direct ON public.payroll_payee_accounts
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
REVOKE ALL ON public.payroll_payee_accounts FROM anon, authenticated;

ALTER TABLE public.payroll_cohort_members ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS payroll_cohort_members_deny_direct ON public.payroll_cohort_members;
CREATE POLICY payroll_cohort_members_deny_direct ON public.payroll_cohort_members
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
REVOKE ALL ON public.payroll_cohort_members FROM anon, authenticated;

ALTER TABLE public.payroll_cohort_inputs ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS payroll_cohort_inputs_deny_direct ON public.payroll_cohort_inputs;
CREATE POLICY payroll_cohort_inputs_deny_direct ON public.payroll_cohort_inputs
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
REVOKE ALL ON public.payroll_cohort_inputs FROM anon, authenticated;

ALTER TABLE public.payroll_calculations ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS payroll_calculations_deny_direct ON public.payroll_calculations;
CREATE POLICY payroll_calculations_deny_direct ON public.payroll_calculations
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
REVOKE ALL ON public.payroll_calculations FROM anon, authenticated;

ALTER TABLE public.payroll_lines ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS payroll_lines_deny_direct ON public.payroll_lines;
CREATE POLICY payroll_lines_deny_direct ON public.payroll_lines
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
REVOKE ALL ON public.payroll_lines FROM anon, authenticated;

ALTER TABLE public.payroll_approvals ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS payroll_approvals_deny_direct ON public.payroll_approvals;
CREATE POLICY payroll_approvals_deny_direct ON public.payroll_approvals
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
REVOKE ALL ON public.payroll_approvals FROM anon, authenticated;

ALTER TABLE public.payroll_approval_invalidations ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS payroll_approval_invalidations_deny_direct ON public.payroll_approval_invalidations;
CREATE POLICY payroll_approval_invalidations_deny_direct ON public.payroll_approval_invalidations
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
REVOKE ALL ON public.payroll_approval_invalidations FROM anon, authenticated;

ALTER TABLE public.payroll_exports ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS payroll_exports_deny_direct ON public.payroll_exports;
CREATE POLICY payroll_exports_deny_direct ON public.payroll_exports
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
REVOKE ALL ON public.payroll_exports FROM anon, authenticated;

ALTER TABLE public.payroll_payslips ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS payroll_payslips_deny_direct ON public.payroll_payslips;
CREATE POLICY payroll_payslips_deny_direct ON public.payroll_payslips
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
REVOKE ALL ON public.payroll_payslips FROM anon, authenticated;

ALTER TABLE public.payroll_instructions ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS payroll_instructions_deny_direct ON public.payroll_instructions;
CREATE POLICY payroll_instructions_deny_direct ON public.payroll_instructions
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
REVOKE ALL ON public.payroll_instructions FROM anon, authenticated;

ALTER TABLE public.payroll_instruction_facts ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS payroll_instruction_facts_deny_direct ON public.payroll_instruction_facts;
CREATE POLICY payroll_instruction_facts_deny_direct ON public.payroll_instruction_facts
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
REVOKE ALL ON public.payroll_instruction_facts FROM anon, authenticated;

ALTER TABLE public.payroll_settlements ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS payroll_settlements_deny_direct ON public.payroll_settlements;
CREATE POLICY payroll_settlements_deny_direct ON public.payroll_settlements
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
REVOKE ALL ON public.payroll_settlements FROM anon, authenticated;

ALTER TABLE public.payroll_returns ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS payroll_returns_deny_direct ON public.payroll_returns;
CREATE POLICY payroll_returns_deny_direct ON public.payroll_returns
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
REVOKE ALL ON public.payroll_returns FROM anon, authenticated;

ALTER TABLE public.payroll_reconciliations ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS payroll_reconciliations_deny_direct ON public.payroll_reconciliations;
CREATE POLICY payroll_reconciliations_deny_direct ON public.payroll_reconciliations
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
REVOKE ALL ON public.payroll_reconciliations FROM anon, authenticated;

ALTER TABLE public.payroll_corrections ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS payroll_corrections_deny_direct ON public.payroll_corrections;
CREATE POLICY payroll_corrections_deny_direct ON public.payroll_corrections
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
REVOKE ALL ON public.payroll_corrections FROM anon, authenticated;

ALTER TABLE public.payroll_correction_approvals ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS payroll_correction_approvals_deny_direct ON public.payroll_correction_approvals;
CREATE POLICY payroll_correction_approvals_deny_direct ON public.payroll_correction_approvals
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
REVOKE ALL ON public.payroll_correction_approvals FROM anon, authenticated;

COMMIT;

-- ---------------------------------------------------------------------------
-- DOWN (rehearsed rollback, expand/contract step 1). Run only before any
-- production payroll fact exists; facts are otherwise retained by policy.
-- ---------------------------------------------------------------------------
-- BEGIN;
-- DROP TABLE IF EXISTS public.payroll_correction_approvals, public.payroll_corrections,
--   public.payroll_reconciliations, public.payroll_returns, public.payroll_settlements,
--   public.payroll_instruction_facts, public.payroll_instructions, public.payroll_payslips,
--   public.payroll_exports, public.payroll_approval_invalidations, public.payroll_approvals,
--   public.payroll_lines, public.payroll_calculations, public.payroll_cohort_inputs,
--   public.payroll_cohort_members, public.payroll_payee_accounts, public.payroll_run_grants,
--   public.payroll_runs, public.payroll_rule_sets;
-- DROP FUNCTION IF EXISTS public.payroll_approvals_bind_run();
-- DROP FUNCTION IF EXISTS public.payroll_runs_guard();
-- DROP FUNCTION IF EXISTS public.payroll_core_append_only();
-- COMMIT;
