-- BPA-WORK-AND-LEAVE (features/feature-43-work-and-leave.md), feature 43.
-- Expand step only: new tables for employment relationships and effective-dated
-- term versions (FR-001/002), schedules (FR-003), time observations and capture
-- capabilities (FR-004..009), timesheets (FR-010), leave policy versions,
-- versioned requests, decisions, restricted evidence, the append-only balance
-- ledger and manual emergency records (FR-011/012), assessments (FR-013/014)
-- and payroll time inputs (FR-015).
--
-- Every table carries tenant_id and the leaf organization_id, enables RLS and
-- denies direct anon/authenticated access: the NestJS backend (service_role,
-- explicit tenant + school predicates) is the only path. Legacy
-- staff_leave_requests / staff_leave_balances are untouched here; their backfill
-- (LEGACY provenance) and contract step are separate, later migrations.
BEGIN;

CREATE OR REPLACE FUNCTION public.bp_work_leave_append_only_guard()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  RAISE EXCEPTION 'append-only table %: % is not permitted', TG_TABLE_NAME, TG_OP
    USING ERRCODE = 'check_violation';
END;
$$;
-- employment_relationships
CREATE TABLE IF NOT EXISTS public.employment_relationships (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  staff_id uuid NOT NULL REFERENCES public.staff(id) ON DELETE RESTRICT,
  contract_evidence_kind text NOT NULL CHECK (contract_evidence_kind IN ('CONTRACT_REFERENCE', 'PAPER_RECORD')),
  contract_evidence_ref text NOT NULL CHECK (char_length(contract_evidence_ref) BETWEEN 1 AND 200 AND contract_evidence_ref !~ '://'),
  starts_on date NOT NULL,
  ends_on date,
  intent_id uuid NOT NULL,
  request_digest text NOT NULL,
  recorded_by uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT employment_relationships_range_check CHECK (ends_on IS NULL OR ends_on >= starts_on),
  CONSTRAINT employment_relationships_intent_key UNIQUE (tenant_id, intent_id)
);
CREATE INDEX IF NOT EXISTS idx_employment_relationships_staff ON public.employment_relationships (tenant_id, organization_id, staff_id);
ALTER TABLE public.employment_relationships ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS employment_relationships_deny_direct ON public.employment_relationships;
CREATE POLICY employment_relationships_deny_direct ON public.employment_relationships
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

-- employment_term_versions
CREATE TABLE IF NOT EXISTS public.employment_term_versions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  employment_id uuid NOT NULL REFERENCES public.employment_relationships(id) ON DELETE RESTRICT,
  staff_id uuid NOT NULL REFERENCES public.staff(id) ON DELETE RESTRICT,
  version integer NOT NULL CHECK (version >= 1),
  effective_from date NOT NULL,
  schedule_ref text,
  location_ref text,
  compensation_ref text,
  benefits_ref text,
  reason text NOT NULL CHECK (btrim(reason) <> '' AND char_length(reason) <= 500),
  prior_version_id uuid REFERENCES public.employment_term_versions(id) ON DELETE RESTRICT,
  corrects_version_id uuid REFERENCES public.employment_term_versions(id) ON DELETE RESTRICT,
  notice_requirement text NOT NULL CHECK (notice_requirement IN ('NONE', 'NOTICE', 'ACCEPTANCE')),
  authorized_by uuid NOT NULL,
  intent_id uuid NOT NULL,
  request_digest text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT employment_term_versions_some_term CHECK (num_nonnulls(schedule_ref, location_ref, compensation_ref, benefits_ref) >= 1),
  CONSTRAINT employment_term_versions_prior_check CHECK ((version = 1) = (prior_version_id IS NULL)),
  CONSTRAINT employment_term_versions_version_key UNIQUE (employment_id, version),
  CONSTRAINT employment_term_versions_intent_key UNIQUE (tenant_id, intent_id)
);
ALTER TABLE public.employment_term_versions ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS employment_term_versions_deny_direct ON public.employment_term_versions;
CREATE POLICY employment_term_versions_deny_direct ON public.employment_term_versions
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
DROP TRIGGER IF EXISTS employment_term_versions_append_only ON public.employment_term_versions;
CREATE TRIGGER employment_term_versions_append_only
  BEFORE UPDATE OR DELETE ON public.employment_term_versions
  FOR EACH ROW EXECUTE FUNCTION public.bp_work_leave_append_only_guard();

-- employment_term_notices
CREATE TABLE IF NOT EXISTS public.employment_term_notices (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  term_version_id uuid NOT NULL REFERENCES public.employment_term_versions(id) ON DELETE RESTRICT,
  staff_id uuid NOT NULL REFERENCES public.staff(id) ON DELETE RESTRICT,
  kind text NOT NULL CHECK (kind IN ('ACKNOWLEDGED', 'ACCEPTED')),
  recorded_by uuid NOT NULL,
  intent_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT employment_term_notices_version_kind_key UNIQUE (term_version_id, kind),
  CONSTRAINT employment_term_notices_intent_key UNIQUE (tenant_id, intent_id)
);
ALTER TABLE public.employment_term_notices ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS employment_term_notices_deny_direct ON public.employment_term_notices;
CREATE POLICY employment_term_notices_deny_direct ON public.employment_term_notices
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
DROP TRIGGER IF EXISTS employment_term_notices_append_only ON public.employment_term_notices;
CREATE TRIGGER employment_term_notices_append_only
  BEFORE UPDATE OR DELETE ON public.employment_term_notices
  FOR EACH ROW EXECUTE FUNCTION public.bp_work_leave_append_only_guard();

-- work_schedule_versions
CREATE TABLE IF NOT EXISTS public.work_schedule_versions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  staff_id uuid NOT NULL REFERENCES public.staff(id) ON DELETE RESTRICT,
  version integer NOT NULL CHECK (version >= 1),
  effective_from date NOT NULL,
  state text NOT NULL CHECK (state IN ('DRAFT', 'PUBLISHED')),
  prior_version_id uuid REFERENCES public.work_schedule_versions(id) ON DELETE RESTRICT,
  notice_required boolean NOT NULL,
  notice_ref text,
  created_by uuid NOT NULL,
  published_by uuid,
  published_at timestamptz,
  intent_id uuid NOT NULL,
  publish_intent_id uuid,
  request_digest text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT work_schedule_versions_notice_check CHECK (notice_required = false OR notice_ref IS NOT NULL),
  CONSTRAINT work_schedule_versions_publish_check CHECK ((state = 'PUBLISHED') = (published_by IS NOT NULL AND published_at IS NOT NULL AND publish_intent_id IS NOT NULL)),
  CONSTRAINT work_schedule_versions_version_key UNIQUE (tenant_id, staff_id, version),
  CONSTRAINT work_schedule_versions_intent_key UNIQUE (tenant_id, intent_id),
  CONSTRAINT work_schedule_versions_publish_intent_key UNIQUE (tenant_id, publish_intent_id)
);
ALTER TABLE public.work_schedule_versions ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS work_schedule_versions_deny_direct ON public.work_schedule_versions;
CREATE POLICY work_schedule_versions_deny_direct ON public.work_schedule_versions
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

-- scheduled_shifts
CREATE TABLE IF NOT EXISTS public.scheduled_shifts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  schedule_version_id uuid NOT NULL REFERENCES public.work_schedule_versions(id) ON DELETE CASCADE,
  day_of_week integer NOT NULL CHECK (day_of_week BETWEEN 1 AND 7),
  starts_local text NOT NULL CHECK (starts_local ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),
  ends_local text NOT NULL CHECK (ends_local ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT scheduled_shifts_order_check CHECK (ends_local > starts_local)
);
CREATE INDEX IF NOT EXISTS idx_scheduled_shifts_version ON public.scheduled_shifts (schedule_version_id);
ALTER TABLE public.scheduled_shifts ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS scheduled_shifts_deny_direct ON public.scheduled_shifts;
CREATE POLICY scheduled_shifts_deny_direct ON public.scheduled_shifts
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

-- capture_capabilities
CREATE TABLE IF NOT EXISTS public.capture_capabilities (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  channel text NOT NULL CHECK (channel IN ('QR', 'CARD', 'LOCATION', 'BIOMETRIC')),
  enabled boolean NOT NULL DEFAULT false,
  impact_assessment_id text,
  accessible_alternative_id text,
  changed_by uuid,
  updated_at timestamptz NOT NULL DEFAULT now(),
  -- FR-008 / FR-009 / O-43-1(c): location and biometric stay off unless BOTH approval ids exist.
  CONSTRAINT capture_capabilities_high_risk_approvals CHECK (
    channel NOT IN ('LOCATION', 'BIOMETRIC')
    OR enabled = false
    OR (impact_assessment_id IS NOT NULL AND accessible_alternative_id IS NOT NULL)
  ),
  CONSTRAINT capture_capabilities_channel_key UNIQUE (tenant_id, organization_id, channel)
);
ALTER TABLE public.capture_capabilities ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS capture_capabilities_deny_direct ON public.capture_capabilities;
CREATE POLICY capture_capabilities_deny_direct ON public.capture_capabilities
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

-- time_observations
CREATE TABLE IF NOT EXISTS public.time_observations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  staff_id uuid NOT NULL REFERENCES public.staff(id) ON DELETE RESTRICT,
  source text NOT NULL CHECK (source IN ('MANUAL', 'QR', 'CARD', 'LOCATION', 'BIOMETRIC')),
  direction text NOT NULL CHECK (direction IN ('IN', 'OUT')),
  observed_at timestamptz NOT NULL,
  work_date date NOT NULL,
  uncertainty_seconds integer NOT NULL CHECK (uncertainty_seconds BETWEEN 0 AND 86400),
  state text NOT NULL CHECK (state IN ('ACCEPTED', 'DISPUTED', 'GAP')),
  device_or_card_ref text,
  device_skew_ms integer,
  capture_nonce text,
  capture_capability_id uuid REFERENCES public.capture_capabilities(id) ON DELETE RESTRICT,
  corrects_id uuid REFERENCES public.time_observations(id) ON DELETE RESTRICT,
  entry_reason text CHECK (entry_reason IS NULL OR char_length(entry_reason) <= 300),
  entered_by uuid NOT NULL,
  intent_id uuid NOT NULL,
  request_digest text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT time_observations_capability_check CHECK (source = 'MANUAL' OR capture_capability_id IS NOT NULL),
  CONSTRAINT time_observations_manual_source_check CHECK (source <> 'MANUAL' OR entry_reason IS NOT NULL),
  CONSTRAINT time_observations_intent_key UNIQUE (tenant_id, intent_id),
  CONSTRAINT time_observations_corrects_key UNIQUE (corrects_id),
  CONSTRAINT time_observations_nonce_key UNIQUE (tenant_id, source, capture_nonce)
);
CREATE INDEX IF NOT EXISTS idx_time_observations_staff_day ON public.time_observations (tenant_id, organization_id, staff_id, work_date);
ALTER TABLE public.time_observations ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS time_observations_deny_direct ON public.time_observations;
CREATE POLICY time_observations_deny_direct ON public.time_observations
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
DROP TRIGGER IF EXISTS time_observations_append_only ON public.time_observations;
CREATE TRIGGER time_observations_append_only
  BEFORE UPDATE OR DELETE ON public.time_observations
  FOR EACH ROW EXECUTE FUNCTION public.bp_work_leave_append_only_guard();

-- timesheets
CREATE TABLE IF NOT EXISTS public.timesheets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  staff_id uuid NOT NULL REFERENCES public.staff(id) ON DELETE RESTRICT,
  period_start date NOT NULL,
  period_end date NOT NULL,
  current_version integer NOT NULL CHECK (current_version >= 1),
  intent_id uuid NOT NULL,
  request_digest text NOT NULL,
  created_by uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT timesheets_period_check CHECK (period_end >= period_start AND period_end - period_start <= 30),
  CONSTRAINT timesheets_period_key UNIQUE (tenant_id, staff_id, period_start),
  CONSTRAINT timesheets_intent_key UNIQUE (tenant_id, intent_id)
);
ALTER TABLE public.timesheets ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS timesheets_deny_direct ON public.timesheets;
CREATE POLICY timesheets_deny_direct ON public.timesheets
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

-- timesheet_versions
CREATE TABLE IF NOT EXISTS public.timesheet_versions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  timesheet_id uuid NOT NULL REFERENCES public.timesheets(id) ON DELETE RESTRICT,
  version integer NOT NULL CHECK (version >= 1),
  state text NOT NULL CHECK (state IN ('PREPARED', 'APPROVED')),
  reason text CHECK (reason IS NULL OR char_length(reason) <= 500),
  decided_by uuid,
  corrects_version_id uuid REFERENCES public.timesheet_versions(id) ON DELETE RESTRICT,
  reviewed_entry_ids uuid[] NOT NULL DEFAULT '{}',
  intent_id uuid NOT NULL,
  request_digest text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  -- FR-010: only a human decision produces APPROVED.
  CONSTRAINT timesheet_versions_human_approval CHECK (state <> 'APPROVED' OR decided_by IS NOT NULL),
  CONSTRAINT timesheet_versions_version_key UNIQUE (timesheet_id, version),
  CONSTRAINT timesheet_versions_intent_key UNIQUE (tenant_id, intent_id)
);
ALTER TABLE public.timesheet_versions ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS timesheet_versions_deny_direct ON public.timesheet_versions;
CREATE POLICY timesheet_versions_deny_direct ON public.timesheet_versions
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
DROP TRIGGER IF EXISTS timesheet_versions_append_only ON public.timesheet_versions;
CREATE TRIGGER timesheet_versions_append_only
  BEFORE UPDATE OR DELETE ON public.timesheet_versions
  FOR EACH ROW EXECUTE FUNCTION public.bp_work_leave_append_only_guard();

-- timesheet_entries
CREATE TABLE IF NOT EXISTS public.timesheet_entries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  timesheet_version_id uuid NOT NULL REFERENCES public.timesheet_versions(id) ON DELETE RESTRICT,
  work_date date NOT NULL,
  minutes integer NOT NULL CHECK (minutes BETWEEN 0 AND 1440),
  entry_state text NOT NULL CHECK (entry_state IN ('OBSERVED', 'DISPUTED', 'UNRESOLVED', 'LEAVE', 'LEAVE_OVERLAP', 'CORRECTED')),
  observation_ids uuid[] NOT NULL DEFAULT '{}',
  leave_request_id uuid
);
CREATE INDEX IF NOT EXISTS idx_timesheet_entries_version ON public.timesheet_entries (timesheet_version_id);
ALTER TABLE public.timesheet_entries ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS timesheet_entries_deny_direct ON public.timesheet_entries;
CREATE POLICY timesheet_entries_deny_direct ON public.timesheet_entries
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
DROP TRIGGER IF EXISTS timesheet_entries_append_only ON public.timesheet_entries;
CREATE TRIGGER timesheet_entries_append_only
  BEFORE UPDATE OR DELETE ON public.timesheet_entries
  FOR EACH ROW EXECUTE FUNCTION public.bp_work_leave_append_only_guard();

-- leave_policy_versions
CREATE TABLE IF NOT EXISTS public.leave_policy_versions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  version integer NOT NULL CHECK (version >= 1),
  effective_from date NOT NULL,
  leave_types jsonb NOT NULL CHECK (jsonb_typeof(leave_types) = 'array' AND jsonb_array_length(leave_types) BETWEEN 1 AND 30),
  source_ref text NOT NULL CHECK (char_length(source_ref) BETWEEN 1 AND 200),
  published_by uuid NOT NULL,
  intent_id uuid NOT NULL,
  request_digest text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT leave_policy_versions_version_key UNIQUE (tenant_id, organization_id, version),
  CONSTRAINT leave_policy_versions_intent_key UNIQUE (tenant_id, intent_id)
);
ALTER TABLE public.leave_policy_versions ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS leave_policy_versions_deny_direct ON public.leave_policy_versions;
CREATE POLICY leave_policy_versions_deny_direct ON public.leave_policy_versions
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
DROP TRIGGER IF EXISTS leave_policy_versions_append_only ON public.leave_policy_versions;
CREATE TRIGGER leave_policy_versions_append_only
  BEFORE UPDATE OR DELETE ON public.leave_policy_versions
  FOR EACH ROW EXECUTE FUNCTION public.bp_work_leave_append_only_guard();

-- leave_requests
CREATE TABLE IF NOT EXISTS public.leave_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  staff_id uuid NOT NULL REFERENCES public.staff(id) ON DELETE RESTRICT,
  requester_user_id uuid NOT NULL,
  policy_version_id uuid NOT NULL REFERENCES public.leave_policy_versions(id) ON DELETE RESTRICT,
  leave_type_code text NOT NULL,
  category text NOT NULL,
  start_date date NOT NULL,
  end_date date NOT NULL,
  days numeric(6,2) NOT NULL CHECK (days > 0),
  reason text CHECK (reason IS NULL OR char_length(reason) <= 500),
  state text NOT NULL CHECK (state IN ('REQUESTED', 'APPROVED', 'PARTLY_APPROVED', 'REJECTED', 'CANCELLED', 'APPEALED')),
  version integer NOT NULL CHECK (version >= 1),
  provenance text NOT NULL DEFAULT 'NATIVE' CHECK (provenance IN ('NATIVE', 'LEGACY')),
  intent_id uuid NOT NULL,
  request_digest text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT leave_requests_dates_check CHECK (end_date >= start_date),
  CONSTRAINT leave_requests_intent_key UNIQUE (tenant_id, intent_id)
);
CREATE INDEX IF NOT EXISTS idx_leave_requests_keyset ON public.leave_requests (tenant_id, organization_id, created_at DESC, id DESC);
ALTER TABLE public.leave_requests ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS leave_requests_deny_direct ON public.leave_requests;
CREATE POLICY leave_requests_deny_direct ON public.leave_requests
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

-- leave_decisions
CREATE TABLE IF NOT EXISTS public.leave_decisions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  leave_request_id uuid NOT NULL REFERENCES public.leave_requests(id) ON DELETE RESTRICT,
  request_version integer NOT NULL CHECK (request_version >= 1),
  outcome text NOT NULL CHECK (outcome IN ('APPROVED', 'PARTLY_APPROVED', 'REJECTED')),
  approved_days numeric(6,2) NOT NULL CHECK (approved_days >= 0),
  reason text NOT NULL CHECK (btrim(reason) <> '' AND char_length(reason) <= 500),
  decided_by uuid NOT NULL,
  appeal_of_id uuid REFERENCES public.leave_decisions(id) ON DELETE RESTRICT,
  intent_id uuid NOT NULL,
  request_digest text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT leave_decisions_rejected_zero CHECK (outcome <> 'REJECTED' OR approved_days = 0),
  CONSTRAINT leave_decisions_one_per_version_key UNIQUE (leave_request_id, request_version),
  CONSTRAINT leave_decisions_intent_key UNIQUE (tenant_id, intent_id)
);
ALTER TABLE public.leave_decisions ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS leave_decisions_deny_direct ON public.leave_decisions;
CREATE POLICY leave_decisions_deny_direct ON public.leave_decisions
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
DROP TRIGGER IF EXISTS leave_decisions_append_only ON public.leave_decisions;
CREATE TRIGGER leave_decisions_append_only
  BEFORE UPDATE OR DELETE ON public.leave_decisions
  FOR EACH ROW EXECUTE FUNCTION public.bp_work_leave_append_only_guard();

-- leave_evidence
CREATE TABLE IF NOT EXISTS public.leave_evidence (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  leave_request_id uuid NOT NULL REFERENCES public.leave_requests(id) ON DELETE RESTRICT,
  category text NOT NULL,
  -- Typed reference only: no URL column and no '/' in the reference.
  evidence_ref text NOT NULL CHECK (evidence_ref ~ '^[A-Za-z0-9._:-]{1,120}$'),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_leave_evidence_request ON public.leave_evidence (leave_request_id);
ALTER TABLE public.leave_evidence ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS leave_evidence_deny_direct ON public.leave_evidence;
CREATE POLICY leave_evidence_deny_direct ON public.leave_evidence
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
DROP TRIGGER IF EXISTS leave_evidence_append_only ON public.leave_evidence;
CREATE TRIGGER leave_evidence_append_only
  BEFORE UPDATE OR DELETE ON public.leave_evidence
  FOR EACH ROW EXECUTE FUNCTION public.bp_work_leave_append_only_guard();

-- leave_balance_ledger
CREATE TABLE IF NOT EXISTS public.leave_balance_ledger (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  staff_id uuid NOT NULL REFERENCES public.staff(id) ON DELETE RESTRICT,
  leave_type_code text NOT NULL,
  policy_version_id uuid REFERENCES public.leave_policy_versions(id) ON DELETE RESTRICT,
  entry_type text NOT NULL CHECK (entry_type IN ('ACCRUAL', 'DEBIT', 'REFUND', 'ADJUSTMENT', 'LEGACY_OPENING')),
  days numeric(6,2) NOT NULL CHECK (days <> 0),
  leave_request_id uuid REFERENCES public.leave_requests(id) ON DELETE RESTRICT,
  decision_id uuid REFERENCES public.leave_decisions(id) ON DELETE RESTRICT,
  intent_id uuid NOT NULL,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT leave_balance_ledger_sign_check CHECK (
    (entry_type = 'DEBIT' AND days < 0) OR (entry_type IN ('ACCRUAL', 'REFUND', 'LEGACY_OPENING') AND days > 0) OR entry_type = 'ADJUSTMENT'
  ),
  CONSTRAINT leave_balance_ledger_policy_check CHECK (entry_type = 'LEGACY_OPENING' OR policy_version_id IS NOT NULL),
  CONSTRAINT leave_balance_ledger_intent_key UNIQUE (tenant_id, staff_id, intent_id)
);
CREATE INDEX IF NOT EXISTS idx_leave_balance_ledger_staff_type ON public.leave_balance_ledger (tenant_id, staff_id, leave_type_code);
ALTER TABLE public.leave_balance_ledger ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS leave_balance_ledger_deny_direct ON public.leave_balance_ledger;
CREATE POLICY leave_balance_ledger_deny_direct ON public.leave_balance_ledger
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
DROP TRIGGER IF EXISTS leave_balance_ledger_append_only ON public.leave_balance_ledger;
CREATE TRIGGER leave_balance_ledger_append_only
  BEFORE UPDATE OR DELETE ON public.leave_balance_ledger
  FOR EACH ROW EXECUTE FUNCTION public.bp_work_leave_append_only_guard();

-- manual_emergency_leave_records
CREATE TABLE IF NOT EXISTS public.manual_emergency_leave_records (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  staff_id uuid NOT NULL REFERENCES public.staff(id) ON DELETE RESTRICT,
  start_date date NOT NULL,
  end_date date NOT NULL,
  recorded_by uuid NOT NULL,
  reconciled_request_id uuid REFERENCES public.leave_requests(id) ON DELETE RESTRICT,
  intent_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT manual_emergency_leave_records_dates_check CHECK (end_date >= start_date),
  CONSTRAINT manual_emergency_leave_records_reconciled_key UNIQUE (reconciled_request_id),
  CONSTRAINT manual_emergency_leave_records_intent_key UNIQUE (tenant_id, intent_id)
);
ALTER TABLE public.manual_emergency_leave_records ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS manual_emergency_leave_records_deny_direct ON public.manual_emergency_leave_records;
CREATE POLICY manual_emergency_leave_records_deny_direct ON public.manual_emergency_leave_records
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

-- performance_criteria_versions
CREATE TABLE IF NOT EXISTS public.performance_criteria_versions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  version integer NOT NULL CHECK (version >= 1),
  purpose text NOT NULL,
  criteria jsonb NOT NULL CHECK (jsonb_typeof(criteria) = 'array'),
  permitted_sources text[] NOT NULL DEFAULT '{}',
  state text NOT NULL CHECK (state IN ('PUBLISHED', 'WITHDRAWN')),
  published_by uuid NOT NULL,
  intent_id uuid NOT NULL,
  request_digest text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT performance_criteria_versions_version_key UNIQUE (tenant_id, organization_id, purpose, version),
  CONSTRAINT performance_criteria_versions_intent_key UNIQUE (tenant_id, intent_id)
);
ALTER TABLE public.performance_criteria_versions ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS performance_criteria_versions_deny_direct ON public.performance_criteria_versions;
CREATE POLICY performance_criteria_versions_deny_direct ON public.performance_criteria_versions
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

-- performance_assessments
CREATE TABLE IF NOT EXISTS public.performance_assessments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  staff_id uuid NOT NULL REFERENCES public.staff(id) ON DELETE RESTRICT,
  purpose text NOT NULL,
  current_version integer NOT NULL CHECK (current_version >= 1),
  intent_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT performance_assessments_intent_key UNIQUE (tenant_id, intent_id)
);
ALTER TABLE public.performance_assessments ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS performance_assessments_deny_direct ON public.performance_assessments;
CREATE POLICY performance_assessments_deny_direct ON public.performance_assessments
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

-- performance_assessment_versions
CREATE TABLE IF NOT EXISTS public.performance_assessment_versions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  assessment_id uuid NOT NULL REFERENCES public.performance_assessments(id) ON DELETE RESTRICT,
  version integer NOT NULL CHECK (version >= 1),
  criteria_version_id uuid NOT NULL REFERENCES public.performance_criteria_versions(id) ON DELETE RESTRICT,
  source_refs jsonb NOT NULL,
  ratings jsonb NOT NULL,
  reasons text NOT NULL CHECK (btrim(reasons) <> '' AND char_length(reasons) <= 2000),
  assessor_user_id uuid NOT NULL,
  corrects_version_id uuid REFERENCES public.performance_assessment_versions(id) ON DELETE RESTRICT,
  intent_id uuid NOT NULL,
  request_digest text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT performance_assessment_versions_version_key UNIQUE (assessment_id, version),
  CONSTRAINT performance_assessment_versions_intent_key UNIQUE (tenant_id, intent_id)
);
ALTER TABLE public.performance_assessment_versions ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS performance_assessment_versions_deny_direct ON public.performance_assessment_versions;
CREATE POLICY performance_assessment_versions_deny_direct ON public.performance_assessment_versions
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
DROP TRIGGER IF EXISTS performance_assessment_versions_append_only ON public.performance_assessment_versions;
CREATE TRIGGER performance_assessment_versions_append_only
  BEFORE UPDATE OR DELETE ON public.performance_assessment_versions
  FOR EACH ROW EXECUTE FUNCTION public.bp_work_leave_append_only_guard();

-- performance_assessment_responses
CREATE TABLE IF NOT EXISTS public.performance_assessment_responses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  assessment_id uuid NOT NULL REFERENCES public.performance_assessments(id) ON DELETE RESTRICT,
  assessment_version integer NOT NULL,
  staff_id uuid NOT NULL REFERENCES public.staff(id) ON DELETE RESTRICT,
  kind text NOT NULL CHECK (kind IN ('RESPONSE', 'ACCOMMODATION_REQUEST')),
  body text NOT NULL CHECK (btrim(body) <> '' AND char_length(body) <= 4000),
  intent_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT performance_assessment_responses_intent_key UNIQUE (tenant_id, intent_id)
);
ALTER TABLE public.performance_assessment_responses ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS performance_assessment_responses_deny_direct ON public.performance_assessment_responses;
CREATE POLICY performance_assessment_responses_deny_direct ON public.performance_assessment_responses
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
DROP TRIGGER IF EXISTS performance_assessment_responses_append_only ON public.performance_assessment_responses;
CREATE TRIGGER performance_assessment_responses_append_only
  BEFORE UPDATE OR DELETE ON public.performance_assessment_responses
  FOR EACH ROW EXECUTE FUNCTION public.bp_work_leave_append_only_guard();

-- performance_assessment_appeals
CREATE TABLE IF NOT EXISTS public.performance_assessment_appeals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  assessment_id uuid NOT NULL REFERENCES public.performance_assessments(id) ON DELETE RESTRICT,
  assessment_version integer NOT NULL,
  staff_id uuid NOT NULL REFERENCES public.staff(id) ON DELETE RESTRICT,
  grounds text NOT NULL CHECK (btrim(grounds) <> '' AND char_length(grounds) <= 2000),
  state text NOT NULL CHECK (state IN ('OPEN', 'UPHELD', 'DISMISSED')),
  intent_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT performance_assessment_appeals_version_key UNIQUE (assessment_id, assessment_version),
  CONSTRAINT performance_assessment_appeals_intent_key UNIQUE (tenant_id, intent_id)
);
ALTER TABLE public.performance_assessment_appeals ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS performance_assessment_appeals_deny_direct ON public.performance_assessment_appeals;
CREATE POLICY performance_assessment_appeals_deny_direct ON public.performance_assessment_appeals
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

-- payroll_time_inputs
CREATE TABLE IF NOT EXISTS public.payroll_time_inputs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  staff_id uuid NOT NULL REFERENCES public.staff(id) ON DELETE RESTRICT,
  cohort_id uuid NOT NULL,
  source_kind text NOT NULL CHECK (source_kind IN ('TIMESHEET', 'LEAVE')),
  source_timesheet_version_id uuid REFERENCES public.timesheet_versions(id) ON DELETE RESTRICT,
  source_leave_decision_id uuid REFERENCES public.leave_decisions(id) ON DELETE RESTRICT,
  adjusts_id uuid REFERENCES public.payroll_time_inputs(id) ON DELETE RESTRICT,
  admitted_by uuid NOT NULL,
  intent_id uuid NOT NULL,
  request_digest text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  -- FR-015: exactly one approved source; raw observations have no column here.
  CONSTRAINT payroll_time_inputs_one_source CHECK (
    (source_kind = 'TIMESHEET' AND source_timesheet_version_id IS NOT NULL AND source_leave_decision_id IS NULL)
    OR (source_kind = 'LEAVE' AND source_leave_decision_id IS NOT NULL AND source_timesheet_version_id IS NULL)
  ),
  CONSTRAINT payroll_time_inputs_adjusts_key UNIQUE (adjusts_id),
  CONSTRAINT payroll_time_inputs_intent_key UNIQUE (tenant_id, intent_id)
);
CREATE INDEX IF NOT EXISTS idx_payroll_time_inputs_cohort_staff ON public.payroll_time_inputs (tenant_id, cohort_id, staff_id);
ALTER TABLE public.payroll_time_inputs ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS payroll_time_inputs_deny_direct ON public.payroll_time_inputs;
CREATE POLICY payroll_time_inputs_deny_direct ON public.payroll_time_inputs
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
DROP TRIGGER IF EXISTS payroll_time_inputs_append_only ON public.payroll_time_inputs;
CREATE TRIGGER payroll_time_inputs_append_only
  BEFORE UPDATE OR DELETE ON public.payroll_time_inputs
  FOR EACH ROW EXECUTE FUNCTION public.bp_work_leave_append_only_guard();

COMMIT;
