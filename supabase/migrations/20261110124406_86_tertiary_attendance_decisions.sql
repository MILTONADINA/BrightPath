-- BPB-TERTIARY-ATTENDANCE-DECISIONS (features/feature-86-tertiary-attendance-decisions.md).
-- Expand-only: new tables, no backfill (no decision is inferred from history) and no
-- change to the school attendance tables. Every table carries tenant_id AND the
-- ADR-006 leaf organization_id with composite same-leaf foreign keys. RLS is enabled
-- and direct client access is denied on every table; the backend (service_role) is
-- the only path and predicates tenant and school explicitly.
-- Evidence, decisions, outcomes and check-ins are append-only (bp_attendance_append_only_guard
-- from 20261110083001_attendance_configured_sessions.sql).
BEGIN;

-- Deny-by-default capability grants (OWNER-GRANT-001). No row = no authority.
CREATE TABLE IF NOT EXISTS public.tertiary_attendance_capability_grants (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL,
  user_id         uuid NOT NULL,
  capability      text NOT NULL CHECK (capability ~ '^tertiary\.[a-z_.]+$'),
  granted_by      uuid NOT NULL,
  granted_at      timestamptz NOT NULL DEFAULT now(),
  expires_at      timestamptz,
  revoked_at      timestamptz,
  created_at      timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT tertiary_att_grants_org_fk FOREIGN KEY (tenant_id, organization_id)
    REFERENCES public.organizations (tenant_id, id) ON DELETE CASCADE,
  CONSTRAINT tertiary_att_grants_not_self CHECK (granted_by <> user_id)
);
CREATE INDEX IF NOT EXISTS idx_tertiary_att_grants_lookup
  ON public.tertiary_attendance_capability_grants (tenant_id, organization_id, user_id, capability);

-- Approved institution rules (eligibility, notice, excuse, exception, engagement model).
CREATE TABLE IF NOT EXISTS public.tertiary_attendance_policy_rules (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL,
  kind            text NOT NULL CHECK (kind IN ('ELIGIBILITY', 'NOTICE', 'EXCUSE', 'EXCEPTION', 'ENGAGEMENT_MODEL')),
  scope_ref       text,
  version_no      integer NOT NULL CHECK (version_no >= 1),
  status          text NOT NULL CHECK (status IN ('DRAFT', 'APPROVED', 'RETIRED')),
  rule            jsonb NOT NULL,
  approved_by     uuid,
  approved_at     timestamptz,
  effective_from  timestamptz,
  effective_to    timestamptz,
  created_at      timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT tertiary_att_policy_rules_org_fk FOREIGN KEY (tenant_id, organization_id)
    REFERENCES public.organizations (tenant_id, id) ON DELETE CASCADE,
  CONSTRAINT tertiary_att_policy_rules_scope_key UNIQUE (tenant_id, organization_id, id),
  CONSTRAINT tertiary_att_policy_rules_version_key UNIQUE (tenant_id, organization_id, kind, scope_ref, version_no),
  CONSTRAINT tertiary_att_policy_rules_approval CHECK (status <> 'APPROVED' OR (approved_by IS NOT NULL AND approved_at IS NOT NULL)),
  CONSTRAINT tertiary_att_policy_rules_window CHECK (effective_to IS NULL OR effective_from IS NULL OR effective_to > effective_from)
);

-- FR-005: versioned late semantics; an absent or REMOVED row means none.
CREATE TABLE IF NOT EXISTS public.attendance_late_policies (
  id                     uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id              uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id        uuid NOT NULL,
  policy_version_id      uuid NOT NULL,
  version_no             integer NOT NULL CHECK (version_no >= 1),
  status                 text NOT NULL CHECK (status IN ('ACTIVE', 'REMOVED')),
  grace_interval_minutes integer CHECK (grace_interval_minutes IS NULL OR grace_interval_minutes >= 0),
  late_state_meaning     text CHECK (late_state_meaning IS NULL OR char_length(late_state_meaning) <= 500),
  aggregate_consequence  text CHECK (aggregate_consequence IS NULL OR char_length(aggregate_consequence) <= 1000),
  supersedes_id          uuid,
  intent_id              uuid NOT NULL,
  request_digest         text NOT NULL,
  created_by             uuid NOT NULL,
  created_at             timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT attendance_late_policies_policy_fk FOREIGN KEY (tenant_id, organization_id, policy_version_id)
    REFERENCES public.attendance_policy_versions (tenant_id, organization_id, id) ON DELETE RESTRICT,
  CONSTRAINT attendance_late_policies_scope_key UNIQUE (tenant_id, organization_id, id),
  CONSTRAINT attendance_late_policies_intent_key UNIQUE (tenant_id, intent_id),
  CONSTRAINT attendance_late_policies_version_key UNIQUE (tenant_id, organization_id, policy_version_id, version_no),
  CONSTRAINT attendance_late_policies_shape CHECK (
    (status = 'REMOVED' AND grace_interval_minutes IS NULL AND late_state_meaning IS NULL AND aggregate_consequence IS NULL)
    OR (status = 'ACTIVE' AND grace_interval_minutes IS NOT NULL AND late_state_meaning IS NOT NULL)
  )
);

-- FR-001 / FR-007: append-only eligibility decision chain.
CREATE TABLE IF NOT EXISTS public.attendance_eligibility_decisions (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id          uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id    uuid NOT NULL,
  learner_id         uuid NOT NULL,
  cohort_id          uuid NOT NULL,
  exam_ref           uuid NOT NULL,
  exam_version       integer NOT NULL CHECK (exam_version >= 1),
  rule_id            uuid NOT NULL,
  projection_version text NOT NULL,
  numerator          integer CHECK (numerator IS NULL OR numerator >= 0),
  denominator        integer NOT NULL CHECK (denominator >= 0),
  base_version       integer NOT NULL CHECK (base_version >= 0),
  version_no         integer NOT NULL,
  state              text NOT NULL CHECK (state IN ('ELIGIBLE', 'INELIGIBLE', 'PENDING', 'UNDER_REVIEW', 'APPEALED', 'OVERRIDDEN')),
  kind               text NOT NULL CHECK (kind IN ('DECISION', 'OVERRIDE', 'CORRECTION')),
  reason             text NOT NULL CHECK (btrim(reason) <> ''),
  notice_reference   text,
  appeal_window_ends timestamptz,
  override_expires   timestamptz,
  supersedes_id      uuid,
  decided_by         uuid NOT NULL,
  intent_id          uuid NOT NULL,
  request_digest     text NOT NULL,
  created_at         timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT attendance_elig_learner_fk FOREIGN KEY (tenant_id, organization_id, learner_id)
    REFERENCES public.students (tenant_id, organization_id, id) ON DELETE RESTRICT,
  CONSTRAINT attendance_elig_cohort_fk FOREIGN KEY (tenant_id, organization_id, cohort_id)
    REFERENCES public.classes (tenant_id, organization_id, id) ON DELETE RESTRICT,
  CONSTRAINT attendance_elig_rule_fk FOREIGN KEY (tenant_id, organization_id, rule_id)
    REFERENCES public.tertiary_attendance_policy_rules (tenant_id, organization_id, id) ON DELETE RESTRICT,
  CONSTRAINT attendance_eligibility_decisions_scope_key UNIQUE (tenant_id, organization_id, id),
  CONSTRAINT attendance_elig_supersedes_fk FOREIGN KEY (tenant_id, organization_id, supersedes_id)
    REFERENCES public.attendance_eligibility_decisions (tenant_id, organization_id, id) ON DELETE RESTRICT,
  CONSTRAINT attendance_eligibility_decisions_intent_key UNIQUE (tenant_id, intent_id),
  CONSTRAINT attendance_eligibility_decisions_chain_key
    UNIQUE (tenant_id, organization_id, learner_id, exam_ref, exam_version, rule_id, base_version),
  CONSTRAINT attendance_elig_version CHECK (version_no = base_version + 1),
  CONSTRAINT attendance_elig_link CHECK ((base_version = 0) = (supersedes_id IS NULL)),
  CONSTRAINT attendance_elig_override CHECK (
    (kind = 'OVERRIDE') = (state = 'OVERRIDDEN') AND (kind <> 'OVERRIDE' OR override_expires IS NOT NULL)
  )
);
CREATE INDEX IF NOT EXISTS idx_att_elig_decisions_learner_exam
  ON public.attendance_eligibility_decisions (tenant_id, organization_id, learner_id, exam_ref);

-- Appeals against a decision, excuse decision, exception decision or notice.
CREATE TABLE IF NOT EXISTS public.attendance_decision_appeals (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id         uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id   uuid NOT NULL,
  target_kind       text NOT NULL CHECK (target_kind IN ('ELIGIBILITY_DECISION', 'EXCUSE_DECISION', 'EXCEPTION_DECISION', 'NOTICE')),
  target_id         uuid NOT NULL,
  target_decided_by uuid NOT NULL,
  learner_id        uuid NOT NULL,
  filed_by          uuid NOT NULL,
  reasons           text NOT NULL CHECK (btrim(reasons) <> ''),
  base_version      integer NOT NULL CHECK (base_version >= 1),
  status            text NOT NULL CHECK (status IN ('OPEN', 'DECIDED')),
  intent_id         uuid NOT NULL,
  request_digest    text NOT NULL,
  created_at        timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT attendance_appeals_learner_fk FOREIGN KEY (tenant_id, organization_id, learner_id)
    REFERENCES public.students (tenant_id, organization_id, id) ON DELETE RESTRICT,
  CONSTRAINT attendance_decision_appeals_scope_key UNIQUE (tenant_id, organization_id, id),
  CONSTRAINT attendance_decision_appeals_intent_key UNIQUE (tenant_id, intent_id)
);
CREATE INDEX IF NOT EXISTS idx_att_appeals_target
  ON public.attendance_decision_appeals (tenant_id, organization_id, target_kind, target_id);

CREATE TABLE IF NOT EXISTS public.attendance_decision_appeal_outcomes (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id         uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id   uuid NOT NULL,
  appeal_id         uuid NOT NULL,
  version_no        integer NOT NULL CHECK (version_no >= 1),
  outcome           text NOT NULL CHECK (outcome IN ('UPHELD', 'NOT_UPHELD')),
  reasons           text NOT NULL CHECK (btrim(reasons) <> ''),
  reviewer_id       uuid NOT NULL,
  target_decided_by uuid NOT NULL,
  intent_id         uuid NOT NULL,
  request_digest    text NOT NULL,
  created_at        timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT attendance_appeal_outcomes_appeal_fk FOREIGN KEY (tenant_id, organization_id, appeal_id)
    REFERENCES public.attendance_decision_appeals (tenant_id, organization_id, id) ON DELETE RESTRICT,
  CONSTRAINT attendance_appeal_outcomes_intent_key UNIQUE (tenant_id, intent_id),
  CONSTRAINT attendance_appeal_outcomes_version_key UNIQUE (tenant_id, organization_id, appeal_id, version_no),
  CONSTRAINT attendance_appeal_outcomes_reviewer CHECK (reviewer_id <> target_decided_by)
);

-- FR-002 / FR-003: notices and their per-channel deliveries (delivery is separate).
CREATE TABLE IF NOT EXISTS public.attendance_notices (
  id                           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id                    uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id              uuid NOT NULL,
  learner_id                   uuid NOT NULL,
  cohort_id                    uuid NOT NULL,
  projection_version           text NOT NULL,
  policy_rule_id               uuid NOT NULL,
  wording_key                  text NOT NULL,
  locale                       text NOT NULL,
  carries_sensitive_percentage boolean NOT NULL,
  state                        text NOT NULL CHECK (state IN ('ISSUED', 'WITHDRAWN', 'CORRECTED')),
  corrects_id                  uuid,
  withdrawn_at                 timestamptz,
  withdrawn_by                 uuid,
  withdrawal_reason            text,
  issued_by                    uuid NOT NULL,
  intent_id                    uuid NOT NULL,
  request_digest               text NOT NULL,
  created_at                   timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT attendance_notices_learner_fk FOREIGN KEY (tenant_id, organization_id, learner_id)
    REFERENCES public.students (tenant_id, organization_id, id) ON DELETE RESTRICT,
  CONSTRAINT attendance_notices_policy_fk FOREIGN KEY (tenant_id, organization_id, policy_rule_id)
    REFERENCES public.tertiary_attendance_policy_rules (tenant_id, organization_id, id) ON DELETE RESTRICT,
  CONSTRAINT attendance_notices_scope_key UNIQUE (tenant_id, organization_id, id),
  CONSTRAINT attendance_notices_corrects_fk FOREIGN KEY (tenant_id, organization_id, corrects_id)
    REFERENCES public.attendance_notices (tenant_id, organization_id, id) ON DELETE RESTRICT,
  CONSTRAINT attendance_notices_intent_key UNIQUE (tenant_id, intent_id),
  CONSTRAINT attendance_notices_withdrawal CHECK ((state = 'WITHDRAWN') = (withdrawn_at IS NOT NULL))
);

CREATE TABLE IF NOT EXISTS public.attendance_notice_deliveries (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL,
  notice_id       uuid NOT NULL,
  channel         text NOT NULL CHECK (channel IN ('IN_APP', 'EMAIL', 'SMS')),
  audience        text NOT NULL CHECK (audience IN ('LEARNER', 'GUARDIAN')),
  recipient_ref   uuid,
  state           text NOT NULL CHECK (state IN ('PENDING', 'DELIVERED', 'DENIED', 'WITHDRAWN')),
  denial_code     text,
  attempted_at    timestamptz,
  created_at      timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT attendance_notice_deliveries_notice_fk FOREIGN KEY (tenant_id, organization_id, notice_id)
    REFERENCES public.attendance_notices (tenant_id, organization_id, id) ON DELETE CASCADE,
  CONSTRAINT attendance_notice_deliveries_denial CHECK ((state = 'DENIED') = (denial_code IS NOT NULL))
);
CREATE INDEX IF NOT EXISTS idx_att_notice_deliveries_notice
  ON public.attendance_notice_deliveries (tenant_id, organization_id, notice_id);

-- FR-004: excuses (operational outcome) and the restricted evidence partition.
CREATE TABLE IF NOT EXISTS public.attendance_excuses (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id          uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id    uuid NOT NULL,
  session_id         uuid NOT NULL,
  learner_id         uuid NOT NULL,
  reason_category    text NOT NULL,
  minimum_evidence   text,
  policy_rule_id     uuid NOT NULL,
  requested_by       uuid NOT NULL,
  outcome            text NOT NULL CHECK (outcome IN ('REQUESTED', 'APPROVED', 'REJECTED')),
  denominator_effect text,
  intent_id          uuid NOT NULL,
  request_digest     text NOT NULL,
  created_at         timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT attendance_excuses_session_fk FOREIGN KEY (tenant_id, organization_id, session_id)
    REFERENCES public.attendance_sessions (tenant_id, organization_id, id) ON DELETE RESTRICT,
  CONSTRAINT attendance_excuses_learner_fk FOREIGN KEY (tenant_id, organization_id, learner_id)
    REFERENCES public.students (tenant_id, organization_id, id) ON DELETE RESTRICT,
  CONSTRAINT attendance_excuses_policy_fk FOREIGN KEY (tenant_id, organization_id, policy_rule_id)
    REFERENCES public.tertiary_attendance_policy_rules (tenant_id, organization_id, id) ON DELETE RESTRICT,
  CONSTRAINT attendance_excuses_scope_key UNIQUE (tenant_id, organization_id, id),
  CONSTRAINT attendance_excuses_intent_key UNIQUE (tenant_id, intent_id)
);

CREATE TABLE IF NOT EXISTS public.attendance_excuse_decisions (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id          uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id    uuid NOT NULL,
  excuse_id          uuid NOT NULL,
  version_no         integer NOT NULL CHECK (version_no >= 1),
  outcome            text NOT NULL CHECK (outcome IN ('APPROVED', 'REJECTED')),
  denominator_effect text,
  reason             text NOT NULL CHECK (btrim(reason) <> ''),
  decided_by         uuid NOT NULL,
  intent_id          uuid NOT NULL,
  request_digest     text NOT NULL,
  created_at         timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT attendance_excuse_decisions_excuse_fk FOREIGN KEY (tenant_id, organization_id, excuse_id)
    REFERENCES public.attendance_excuses (tenant_id, organization_id, id) ON DELETE RESTRICT,
  CONSTRAINT attendance_excuse_decisions_intent_key UNIQUE (tenant_id, intent_id),
  CONSTRAINT attendance_excuse_decisions_version_key UNIQUE (tenant_id, organization_id, excuse_id, version_no)
);

CREATE TABLE IF NOT EXISTS public.attendance_excuse_evidence (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL,
  excuse_id       uuid NOT NULL,
  evidence_ref    text NOT NULL,
  scan_state      text NOT NULL CHECK (scan_state IN ('QUARANTINED', 'CLEAN')),
  created_at      timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT attendance_excuse_evidence_excuse_fk FOREIGN KEY (tenant_id, organization_id, excuse_id)
    REFERENCES public.attendance_excuses (tenant_id, organization_id, id) ON DELETE RESTRICT
);
CREATE INDEX IF NOT EXISTS idx_att_excuse_evidence_excuse
  ON public.attendance_excuse_evidence (tenant_id, organization_id, excuse_id);

-- FR-006: engagement indicators (written only by an approved model pipeline).
CREATE TABLE IF NOT EXISTS public.engagement_indicators (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id          uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id    uuid NOT NULL,
  model_rule_id      uuid NOT NULL,
  cohort_key         text NOT NULL,
  cohort_size        integer NOT NULL CHECK (cohort_size >= 0),
  source_complete    boolean NOT NULL,
  indicator          jsonb NOT NULL,
  interpretation     text NOT NULL,
  contestation_state text NOT NULL CHECK (contestation_state IN ('NONE', 'CONTESTED', 'UNDER_REVIEW', 'RESOLVED')),
  created_at         timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT engagement_indicators_model_fk FOREIGN KEY (tenant_id, organization_id, model_rule_id)
    REFERENCES public.tertiary_attendance_policy_rules (tenant_id, organization_id, id) ON DELETE RESTRICT
);
CREATE INDEX IF NOT EXISTS idx_engagement_indicators_model
  ON public.engagement_indicators (tenant_id, organization_id, model_rule_id);

-- FR-008: academic exceptions; the requester never approves (database CHECK too).
CREATE TABLE IF NOT EXISTS public.academic_exceptions (
  id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id           uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id     uuid NOT NULL,
  learner_id          uuid NOT NULL,
  exam_ref            uuid NOT NULL,
  exam_version        integer NOT NULL CHECK (exam_version >= 1),
  rule_id             uuid NOT NULL,
  exception_policy_id uuid NOT NULL,
  reason              text NOT NULL CHECK (btrim(reason) <> ''),
  evidence_refs       text[] NOT NULL CHECK (cardinality(evidence_refs) >= 1),
  requested_by        uuid NOT NULL,
  approved_by         uuid,
  state               text NOT NULL CHECK (state IN ('REQUESTED', 'APPROVED', 'REJECTED', 'SUPERSEDED')),
  expires_at          timestamptz NOT NULL,
  decided_at          timestamptz,
  decision_reason     text,
  supersedes_id       uuid,
  intent_id           uuid NOT NULL,
  request_digest      text NOT NULL,
  decision_intent_id  uuid,
  decision_digest     text,
  created_at          timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT academic_exceptions_learner_fk FOREIGN KEY (tenant_id, organization_id, learner_id)
    REFERENCES public.students (tenant_id, organization_id, id) ON DELETE RESTRICT,
  CONSTRAINT academic_exceptions_rule_fk FOREIGN KEY (tenant_id, organization_id, rule_id)
    REFERENCES public.tertiary_attendance_policy_rules (tenant_id, organization_id, id) ON DELETE RESTRICT,
  CONSTRAINT academic_exceptions_policy_fk FOREIGN KEY (tenant_id, organization_id, exception_policy_id)
    REFERENCES public.tertiary_attendance_policy_rules (tenant_id, organization_id, id) ON DELETE RESTRICT,
  CONSTRAINT academic_exceptions_scope_key UNIQUE (tenant_id, organization_id, id),
  CONSTRAINT academic_exceptions_supersedes_fk FOREIGN KEY (tenant_id, organization_id, supersedes_id)
    REFERENCES public.academic_exceptions (tenant_id, organization_id, id) ON DELETE RESTRICT,
  CONSTRAINT academic_exceptions_intent_key UNIQUE (tenant_id, intent_id),
  CONSTRAINT academic_exceptions_decision_intent_key UNIQUE (tenant_id, decision_intent_id),
  CONSTRAINT academic_exceptions_separation_of_duties CHECK (approved_by IS NULL OR approved_by <> requested_by),
  CONSTRAINT academic_exceptions_decided CHECK ((state = 'REQUESTED') = (approved_by IS NULL))
);

-- FR-009: feature-phone check-ins are evidence only; one row per provider message.
CREATE TABLE IF NOT EXISTS public.feature_phone_checkins (
  id                   uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id            uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id      uuid NOT NULL,
  channel              text NOT NULL CHECK (channel IN ('SMS', 'USSD')),
  provider             text NOT NULL,
  provider_account_ref text NOT NULL,
  identity_binding_ref text,
  session_ref          text,
  replay_key           text NOT NULL,
  outcome              text NOT NULL CHECK (outcome IN ('EVIDENCE_ONLY', 'DENIED')),
  denial_code          text,
  received_at          timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT feature_phone_checkins_org_fk FOREIGN KEY (tenant_id, organization_id)
    REFERENCES public.organizations (tenant_id, id) ON DELETE CASCADE,
  CONSTRAINT feature_phone_checkins_replay_key UNIQUE (tenant_id, provider, replay_key),
  CONSTRAINT feature_phone_checkins_denial CHECK ((outcome = 'DENIED') = (denial_code IS NOT NULL))
);

-- FR-010 / FR-011: activation evidence and boundary-case records.
CREATE TABLE IF NOT EXISTS public.capture_method_activation_evidence (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL,
  method          text NOT NULL,
  evidence_kind   text NOT NULL CHECK (evidence_kind IN (
    'cohort_prevalence', 'coercion', 'false_accept_rate', 'false_reject_rate', 'demographic_bias',
    'accessible_fallback', 'hardware_lifecycle', 'support', 'offline_trust', 'breach_recovery', 'total_cost')),
  measured        boolean NOT NULL,
  measurement     jsonb NOT NULL,
  evidence_ref    text NOT NULL,
  measured_at     timestamptz NOT NULL,
  expires_at      timestamptz NOT NULL,
  recorded_by     uuid NOT NULL,
  intent_id       uuid NOT NULL,
  request_digest  text NOT NULL,
  created_at      timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT capture_method_evidence_org_fk FOREIGN KEY (tenant_id, organization_id)
    REFERENCES public.organizations (tenant_id, id) ON DELETE CASCADE,
  CONSTRAINT capture_method_evidence_intent_key UNIQUE (tenant_id, intent_id),
  CONSTRAINT capture_method_evidence_window CHECK (expires_at > measured_at)
);
CREATE INDEX IF NOT EXISTS idx_capture_method_evidence_method
  ON public.capture_method_activation_evidence (tenant_id, organization_id, method);

CREATE TABLE IF NOT EXISTS public.boundary_case_records (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id       uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL,
  operation       text NOT NULL,
  case_name       text NOT NULL,
  passed          boolean NOT NULL,
  expected_result text NOT NULL CHECK (btrim(expected_result) <> ''),
  safe_signal     text NOT NULL CHECK (btrim(safe_signal) <> ''),
  containment     text NOT NULL CHECK (btrim(containment) <> ''),
  recovery        text NOT NULL CHECK (btrim(recovery) <> ''),
  evidence_ref    text NOT NULL CHECK (btrim(evidence_ref) <> ''),
  recorded_by     uuid NOT NULL,
  intent_id       uuid NOT NULL,
  request_digest  text NOT NULL,
  created_at      timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT boundary_case_records_org_fk FOREIGN KEY (tenant_id, organization_id)
    REFERENCES public.organizations (tenant_id, id) ON DELETE CASCADE,
  CONSTRAINT boundary_case_records_intent_key UNIQUE (tenant_id, intent_id)
);
CREATE INDEX IF NOT EXISTS idx_boundary_case_records_operation
  ON public.boundary_case_records (tenant_id, organization_id, operation);

-- Row level security: enabled on every table, direct client access denied.
ALTER TABLE public.tertiary_attendance_capability_grants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tertiary_attendance_policy_rules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.attendance_late_policies ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.attendance_eligibility_decisions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.attendance_decision_appeals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.attendance_decision_appeal_outcomes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.attendance_notices ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.attendance_notice_deliveries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.attendance_excuses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.attendance_excuse_decisions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.attendance_excuse_evidence ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.engagement_indicators ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.academic_exceptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.feature_phone_checkins ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.capture_method_activation_evidence ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.boundary_case_records ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS tertiary_attendance_capability_grants_deny_direct ON public.tertiary_attendance_capability_grants;
CREATE POLICY tertiary_attendance_capability_grants_deny_direct ON public.tertiary_attendance_capability_grants
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
DROP POLICY IF EXISTS tertiary_attendance_policy_rules_deny_direct ON public.tertiary_attendance_policy_rules;
CREATE POLICY tertiary_attendance_policy_rules_deny_direct ON public.tertiary_attendance_policy_rules
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
DROP POLICY IF EXISTS attendance_late_policies_deny_direct ON public.attendance_late_policies;
CREATE POLICY attendance_late_policies_deny_direct ON public.attendance_late_policies
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
DROP POLICY IF EXISTS attendance_eligibility_decisions_deny_direct ON public.attendance_eligibility_decisions;
CREATE POLICY attendance_eligibility_decisions_deny_direct ON public.attendance_eligibility_decisions
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
DROP POLICY IF EXISTS attendance_decision_appeals_deny_direct ON public.attendance_decision_appeals;
CREATE POLICY attendance_decision_appeals_deny_direct ON public.attendance_decision_appeals
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
DROP POLICY IF EXISTS attendance_decision_appeal_outcomes_deny_direct ON public.attendance_decision_appeal_outcomes;
CREATE POLICY attendance_decision_appeal_outcomes_deny_direct ON public.attendance_decision_appeal_outcomes
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
DROP POLICY IF EXISTS attendance_notices_deny_direct ON public.attendance_notices;
CREATE POLICY attendance_notices_deny_direct ON public.attendance_notices
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
DROP POLICY IF EXISTS attendance_notice_deliveries_deny_direct ON public.attendance_notice_deliveries;
CREATE POLICY attendance_notice_deliveries_deny_direct ON public.attendance_notice_deliveries
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
DROP POLICY IF EXISTS attendance_excuses_deny_direct ON public.attendance_excuses;
CREATE POLICY attendance_excuses_deny_direct ON public.attendance_excuses
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
DROP POLICY IF EXISTS attendance_excuse_decisions_deny_direct ON public.attendance_excuse_decisions;
CREATE POLICY attendance_excuse_decisions_deny_direct ON public.attendance_excuse_decisions
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
DROP POLICY IF EXISTS attendance_excuse_evidence_deny_direct ON public.attendance_excuse_evidence;
CREATE POLICY attendance_excuse_evidence_deny_direct ON public.attendance_excuse_evidence
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
DROP POLICY IF EXISTS engagement_indicators_deny_direct ON public.engagement_indicators;
CREATE POLICY engagement_indicators_deny_direct ON public.engagement_indicators
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
DROP POLICY IF EXISTS academic_exceptions_deny_direct ON public.academic_exceptions;
CREATE POLICY academic_exceptions_deny_direct ON public.academic_exceptions
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
DROP POLICY IF EXISTS feature_phone_checkins_deny_direct ON public.feature_phone_checkins;
CREATE POLICY feature_phone_checkins_deny_direct ON public.feature_phone_checkins
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
DROP POLICY IF EXISTS capture_method_activation_evidence_deny_direct ON public.capture_method_activation_evidence;
CREATE POLICY capture_method_activation_evidence_deny_direct ON public.capture_method_activation_evidence
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
DROP POLICY IF EXISTS boundary_case_records_deny_direct ON public.boundary_case_records;
CREATE POLICY boundary_case_records_deny_direct ON public.boundary_case_records
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

-- Append-only evidence and decision tables (no UPDATE, DELETE or TRUNCATE).
DROP TRIGGER IF EXISTS attendance_eligibility_decisions_append_only ON public.attendance_eligibility_decisions;
CREATE TRIGGER attendance_eligibility_decisions_append_only
  BEFORE UPDATE OR DELETE ON public.attendance_eligibility_decisions
  FOR EACH ROW EXECUTE FUNCTION public.bp_attendance_append_only_guard();
DROP TRIGGER IF EXISTS attendance_decision_appeal_outcomes_append_only ON public.attendance_decision_appeal_outcomes;
CREATE TRIGGER attendance_decision_appeal_outcomes_append_only
  BEFORE UPDATE OR DELETE ON public.attendance_decision_appeal_outcomes
  FOR EACH ROW EXECUTE FUNCTION public.bp_attendance_append_only_guard();
DROP TRIGGER IF EXISTS attendance_late_policies_append_only ON public.attendance_late_policies;
CREATE TRIGGER attendance_late_policies_append_only
  BEFORE UPDATE OR DELETE ON public.attendance_late_policies
  FOR EACH ROW EXECUTE FUNCTION public.bp_attendance_append_only_guard();
DROP TRIGGER IF EXISTS attendance_excuse_decisions_append_only ON public.attendance_excuse_decisions;
CREATE TRIGGER attendance_excuse_decisions_append_only
  BEFORE UPDATE OR DELETE ON public.attendance_excuse_decisions
  FOR EACH ROW EXECUTE FUNCTION public.bp_attendance_append_only_guard();
DROP TRIGGER IF EXISTS feature_phone_checkins_append_only ON public.feature_phone_checkins;
CREATE TRIGGER feature_phone_checkins_append_only
  BEFORE UPDATE OR DELETE ON public.feature_phone_checkins
  FOR EACH ROW EXECUTE FUNCTION public.bp_attendance_append_only_guard();
DROP TRIGGER IF EXISTS capture_method_activation_evidence_append_only ON public.capture_method_activation_evidence;
CREATE TRIGGER capture_method_activation_evidence_append_only
  BEFORE UPDATE OR DELETE ON public.capture_method_activation_evidence
  FOR EACH ROW EXECUTE FUNCTION public.bp_attendance_append_only_guard();
DROP TRIGGER IF EXISTS boundary_case_records_append_only ON public.boundary_case_records;
CREATE TRIGGER boundary_case_records_append_only
  BEFORE UPDATE OR DELETE ON public.boundary_case_records
  FOR EACH ROW EXECUTE FUNCTION public.bp_attendance_append_only_guard();

COMMIT;
