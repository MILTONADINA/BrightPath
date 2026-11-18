-- Feature 48: BPB-ALUMNI-ONBOARDING-EVENTS-CONTRIBUTION
-- (features/feature-48-alumni-onboarding-events-contribution.md, Data Model Requirements).
--
-- Expand-only: new tables, two trigger functions and indexes. No existing
-- table, column or row changes. Every table carries tenant_id and the ADR-006
-- leaf organization_id. Client roles are denied directly; the backend uses
-- service_role (bypasses RLS) and carries explicit tenant and school predicates.
-- No operation is admitted by FIRST_SCHOOL_PORTAL_V1; the tables stay empty
-- until a signed profile enables a flag. Down: drop the added objects only.
BEGIN;

CREATE TABLE IF NOT EXISTS public.alumni_eligibility (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE NO ACTION,
  student_id uuid NOT NULL REFERENCES public.students(id) ON DELETE NO ACTION,
  award_ref_id uuid NOT NULL,
  purpose_ref text NOT NULL,
  legal_basis_ref text NOT NULL,
  state text NOT NULL DEFAULT 'ELIGIBLE',
  version integer NOT NULL DEFAULT 1,
  intent_id text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT alumni_eligibility_award_key UNIQUE (tenant_id, award_ref_id),
  CONSTRAINT alumni_eligibility_intent_key UNIQUE (tenant_id, intent_id),
  CONSTRAINT alumni_eligibility_state_check CHECK (
    state IN ('ELIGIBLE', 'INVITED', 'DECLINED', 'EXPIRED', 'BOUNCED', 'WITHDRAWN', 'BOUND')
  ),
  CONSTRAINT alumni_eligibility_refs_check CHECK (btrim(purpose_ref) <> '' AND btrim(legal_basis_ref) <> '')
);

CREATE INDEX IF NOT EXISTS idx_alumni_eligibility_scope ON public.alumni_eligibility (tenant_id, organization_id);

CREATE TABLE IF NOT EXISTS public.alumni_identity_bindings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE NO ACTION,
  student_id uuid NOT NULL REFERENCES public.students(id) ON DELETE NO ACTION,
  principal_id uuid NOT NULL,
  alumni_profile_id uuid,
  evidence_ref text NOT NULL,
  version integer NOT NULL DEFAULT 1,
  intent_id text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT alumni_identity_bindings_principal_key UNIQUE (tenant_id, organization_id, principal_id),
  CONSTRAINT alumni_identity_bindings_graduate_key UNIQUE (tenant_id, organization_id, student_id),
  CONSTRAINT alumni_identity_bindings_intent_key UNIQUE (tenant_id, intent_id)
);

CREATE INDEX IF NOT EXISTS idx_alumni_identity_bindings_scope ON public.alumni_identity_bindings (tenant_id, organization_id);

CREATE TABLE IF NOT EXISTS public.alumni_invitations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE NO ACTION,
  eligibility_id uuid NOT NULL REFERENCES public.alumni_eligibility(id) ON DELETE NO ACTION,
  secret_hash char(64) NOT NULL,
  destination_ref text NOT NULL,
  purpose_ref text NOT NULL,
  expires_at timestamptz NOT NULL,
  state text NOT NULL DEFAULT 'ISSUED',
  claim_attempts integer NOT NULL DEFAULT 0,
  bound_principal_id uuid,
  binding_id uuid REFERENCES public.alumni_identity_bindings(id) ON DELETE NO ACTION,
  issued_by uuid NOT NULL,
  intent_id text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT alumni_invitations_secret_key UNIQUE (secret_hash),
  CONSTRAINT alumni_invitations_intent_key UNIQUE (tenant_id, intent_id),
  CONSTRAINT alumni_invitations_hash_check CHECK (secret_hash ~ '^[0-9a-f]{64}$'),
  CONSTRAINT alumni_invitations_attempts_check CHECK (claim_attempts BETWEEN 0 AND 3),
  CONSTRAINT alumni_invitations_state_check CHECK (
    state IN ('ISSUED', 'ACCEPTED', 'DECLINED', 'EXPIRED', 'BOUNCED', 'REVOKED')
  )
);

CREATE INDEX IF NOT EXISTS idx_alumni_invitations_scope ON public.alumni_invitations (tenant_id, organization_id);

CREATE TABLE IF NOT EXISTS public.restricted_funds (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE NO ACTION,
  purpose_ref text NOT NULL,
  currency varchar(3) NOT NULL,
  status text NOT NULL DEFAULT 'ACTIVE',
  version integer NOT NULL DEFAULT 1,
  created_by uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT restricted_funds_currency_check CHECK (currency ~ '^[A-Z]{3}$'),
  CONSTRAINT restricted_funds_status_check CHECK (status IN ('ACTIVE', 'CLOSED'))
);

CREATE INDEX IF NOT EXISTS idx_restricted_funds_scope ON public.restricted_funds (tenant_id, organization_id);

CREATE TABLE IF NOT EXISTS public.alumni_fund_allocations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE NO ACTION,
  settlement_id uuid NOT NULL REFERENCES public.payments(id) ON DELETE NO ACTION,
  contribution_family_id uuid NOT NULL REFERENCES public.alumni_contribution_families(id) ON DELETE NO ACTION,
  fund_id uuid NOT NULL REFERENCES public.restricted_funds(id) ON DELETE NO ACTION,
  currency varchar(3) NOT NULL,
  amount_minor bigint NOT NULL,
  catalogue_operation_id text NOT NULL,
  intent_id text NOT NULL,
  request_digest char(64) NOT NULL,
  corrects_id uuid REFERENCES public.alumni_fund_allocations(id) ON DELETE NO ACTION,
  reason text,
  fund_version integer NOT NULL,
  created_by uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT alumni_fund_allocations_intent_key UNIQUE (tenant_id, settlement_id, intent_id),
  CONSTRAINT alumni_fund_allocations_amount_check CHECK (amount_minor <> 0),
  CONSTRAINT alumni_fund_allocations_currency_check CHECK (currency ~ '^[A-Z]{3}$'),
  CONSTRAINT alumni_fund_allocations_digest_check CHECK (request_digest ~ '^[0-9a-f]{64}$'),
  CONSTRAINT alumni_fund_allocations_operation_check CHECK (
    (catalogue_operation_id = 'finance.fund.allocate' AND corrects_id IS NULL AND amount_minor > 0)
    OR (catalogue_operation_id = 'finance.fund.correct' AND corrects_id IS NOT NULL
        AND reason IS NOT NULL AND btrim(reason) <> '' AND char_length(reason) <= 500)
  )
);

CREATE INDEX IF NOT EXISTS idx_alumni_fund_allocations_scope ON public.alumni_fund_allocations (tenant_id, organization_id);

CREATE TABLE IF NOT EXISTS public.alumni_service_acceptances (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE NO ACTION,
  contribution_family_id uuid NOT NULL REFERENCES public.alumni_contribution_families(id) ON DELETE NO ACTION,
  offer_version integer NOT NULL,
  accepted_by uuid NOT NULL,
  intent_id text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT alumni_service_acceptances_family_key UNIQUE (contribution_family_id),
  CONSTRAINT alumni_service_acceptances_intent_key UNIQUE (tenant_id, intent_id)
);

CREATE INDEX IF NOT EXISTS idx_alumni_service_acceptances_scope ON public.alumni_service_acceptances (tenant_id, organization_id);

CREATE TABLE IF NOT EXISTS public.alumni_service_schedules (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE NO ACTION,
  contribution_family_id uuid NOT NULL REFERENCES public.alumni_contribution_families(id) ON DELETE NO ACTION,
  acceptance_id uuid NOT NULL REFERENCES public.alumni_service_acceptances(id) ON DELETE NO ACTION,
  scheduled_at timestamptz NOT NULL,
  scheduled_by uuid NOT NULL,
  intent_id text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT alumni_service_schedules_family_key UNIQUE (contribution_family_id),
  CONSTRAINT alumni_service_schedules_intent_key UNIQUE (tenant_id, intent_id)
);

CREATE INDEX IF NOT EXISTS idx_alumni_service_schedules_scope ON public.alumni_service_schedules (tenant_id, organization_id);

CREATE TABLE IF NOT EXISTS public.alumni_service_completion_evidence (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE NO ACTION,
  contribution_family_id uuid NOT NULL REFERENCES public.alumni_contribution_families(id) ON DELETE NO ACTION,
  schedule_id uuid NOT NULL REFERENCES public.alumni_service_schedules(id) ON DELETE NO ACTION,
  evidence_ref text NOT NULL,
  outcome text NOT NULL,
  verified_by uuid NOT NULL,
  intent_id text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT alumni_service_completion_evidence_intent_key UNIQUE (tenant_id, intent_id),
  CONSTRAINT alumni_service_completion_evidence_ref_check CHECK (btrim(evidence_ref) <> ''),
  CONSTRAINT alumni_service_completion_evidence_outcome_check CHECK (outcome IN ('PERFORMED', 'MISSED', 'UNPROVED'))
);

CREATE INDEX IF NOT EXISTS idx_alumni_service_completion_evidence_scope ON public.alumni_service_completion_evidence (tenant_id, organization_id);

CREATE TABLE IF NOT EXISTS public.alumni_event_publications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE NO ACTION,
  event_id uuid NOT NULL REFERENCES public.alumni_events(id) ON DELETE NO ACTION,
  event_version_id uuid NOT NULL,
  event_version integer NOT NULL,
  audience_rule_version_id uuid NOT NULL,
  audience_size integer NOT NULL,
  capacity integer NOT NULL,
  window_start timestamptz NOT NULL,
  window_end timestamptz NOT NULL,
  state text NOT NULL DEFAULT 'PUBLISHED',
  published_by uuid NOT NULL,
  intent_id text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT alumni_event_publications_version_key UNIQUE (tenant_id, event_id, event_version),
  CONSTRAINT alumni_event_publications_intent_key UNIQUE (tenant_id, intent_id),
  CONSTRAINT alumni_event_publications_window_check CHECK (window_end > window_start),
  CONSTRAINT alumni_event_publications_capacity_check CHECK (capacity > 0 AND audience_size >= 0),
  CONSTRAINT alumni_event_publications_state_check CHECK (state IN ('PUBLISHED', 'SUPERSEDED'))
);

CREATE INDEX IF NOT EXISTS idx_alumni_event_publications_scope ON public.alumni_event_publications (tenant_id, organization_id);

CREATE TABLE IF NOT EXISTS public.alumni_event_invitations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE NO ACTION,
  publication_id uuid NOT NULL REFERENCES public.alumni_event_publications(id) ON DELETE NO ACTION,
  recipient_profile_id uuid NOT NULL,
  consent_receipt_id text,
  state text NOT NULL DEFAULT 'QUEUED',
  decided_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT alumni_event_invitations_recipient_key UNIQUE (publication_id, recipient_profile_id),
  CONSTRAINT alumni_event_invitations_state_check CHECK (state IN ('QUEUED', 'DISPATCHED', 'DENIED', 'FAILED')),
  CONSTRAINT alumni_event_invitations_receipt_check CHECK (state <> 'DISPATCHED' OR consent_receipt_id IS NOT NULL)
);

CREATE INDEX IF NOT EXISTS idx_alumni_event_invitations_scope ON public.alumni_event_invitations (tenant_id, organization_id);

CREATE TABLE IF NOT EXISTS public.alumni_event_ops_check_ins (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE NO ACTION,
  event_id uuid NOT NULL REFERENCES public.alumni_events(id) ON DELETE NO ACTION,
  event_version integer NOT NULL,
  participant_id uuid NOT NULL REFERENCES public.alumni_event_registrations(id) ON DELETE NO ACTION,
  actor_or_device text NOT NULL,
  occurred_at timestamptz NOT NULL,
  corrects_id uuid REFERENCES public.alumni_event_ops_check_ins(id) ON DELETE NO ACTION,
  correction_reason text,
  intent_id text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT alumni_event_ops_check_ins_intent_key UNIQUE (tenant_id, intent_id),
  CONSTRAINT alumni_event_ops_check_ins_correction_check CHECK (
    corrects_id IS NULL OR (correction_reason IS NOT NULL AND btrim(correction_reason) <> '')
  )
);

CREATE INDEX IF NOT EXISTS idx_alumni_event_ops_check_ins_scope ON public.alumni_event_ops_check_ins (tenant_id, organization_id);

CREATE TABLE IF NOT EXISTS public.alumni_event_ops_attendance_decisions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE NO ACTION,
  event_id uuid NOT NULL REFERENCES public.alumni_events(id) ON DELETE NO ACTION,
  event_version integer NOT NULL,
  participant_id uuid NOT NULL REFERENCES public.alumni_event_registrations(id) ON DELETE NO ACTION,
  check_in_id uuid NOT NULL REFERENCES public.alumni_event_ops_check_ins(id) ON DELETE NO ACTION,
  outcome text NOT NULL,
  reason text NOT NULL,
  version integer NOT NULL,
  decided_by uuid NOT NULL,
  intent_id text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT alumni_event_ops_attendance_decisions_version_key UNIQUE (tenant_id, event_id, participant_id, version),
  CONSTRAINT alumni_event_ops_attendance_decisions_intent_key UNIQUE (tenant_id, intent_id),
  CONSTRAINT alumni_event_ops_attendance_decisions_outcome_check CHECK (outcome IN ('PRESENT', 'ABSENT')),
  CONSTRAINT alumni_event_ops_attendance_decisions_reason_check CHECK (btrim(reason) <> '' AND char_length(reason) <= 500)
);

CREATE INDEX IF NOT EXISTS idx_alumni_event_ops_attendance_decisions_scope ON public.alumni_event_ops_attendance_decisions (tenant_id, organization_id);

CREATE TABLE IF NOT EXISTS public.alumni_event_media_versions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE NO ACTION,
  event_id uuid NOT NULL REFERENCES public.alumni_events(id) ON DELETE NO ACTION,
  object_ref text NOT NULL,
  fields text[] NOT NULL,
  audience text NOT NULL,
  version integer NOT NULL DEFAULT 1,
  subject_participant_ids uuid[] NOT NULL,
  publisher_id uuid NOT NULL,
  state text NOT NULL DEFAULT 'DRAFT',
  intent_id text NOT NULL,
  publish_intent_id text,
  published_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT alumni_event_media_versions_intent_key UNIQUE (tenant_id, intent_id),
  CONSTRAINT alumni_event_media_versions_state_check CHECK (state IN ('DRAFT', 'PUBLISHED', 'WITHDRAWN'))
);

CREATE INDEX IF NOT EXISTS idx_alumni_event_media_versions_scope ON public.alumni_event_media_versions (tenant_id, organization_id);

CREATE TABLE IF NOT EXISTS public.alumni_event_feedback_grants (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE NO ACTION,
  event_id uuid NOT NULL REFERENCES public.alumni_events(id) ON DELETE NO ACTION,
  participant_id uuid NOT NULL REFERENCES public.alumni_event_registrations(id) ON DELETE NO ACTION,
  purpose text NOT NULL,
  audience text NOT NULL,
  granted_at timestamptz NOT NULL,
  withdrawn_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT alumni_event_feedback_grants_purpose_check CHECK (purpose = 'EVENT_FEEDBACK')
);

CREATE INDEX IF NOT EXISTS idx_alumni_event_feedback_grants_scope ON public.alumni_event_feedback_grants (tenant_id, organization_id);

CREATE TABLE IF NOT EXISTS public.alumni_event_feedback_responses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE NO ACTION,
  grant_id uuid NOT NULL REFERENCES public.alumni_event_feedback_grants(id) ON DELETE NO ACTION,
  event_id uuid NOT NULL REFERENCES public.alumni_events(id) ON DELETE NO ACTION,
  participant_id uuid NOT NULL REFERENCES public.alumni_event_registrations(id) ON DELETE NO ACTION,
  answers jsonb NOT NULL,
  version integer NOT NULL DEFAULT 1,
  receipt_id uuid NOT NULL DEFAULT gen_random_uuid(),
  intent_id text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT alumni_event_feedback_responses_grant_key UNIQUE (grant_id),
  CONSTRAINT alumni_event_feedback_responses_intent_key UNIQUE (tenant_id, intent_id)
);

CREATE INDEX IF NOT EXISTS idx_alumni_event_feedback_responses_scope ON public.alumni_event_feedback_responses (tenant_id, organization_id);

CREATE TABLE IF NOT EXISTS public.alumni_event_thanks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE NO ACTION,
  event_id uuid NOT NULL REFERENCES public.alumni_events(id) ON DELETE NO ACTION,
  author_id uuid NOT NULL,
  recipient_profile_id uuid NOT NULL REFERENCES public.alumni_event_registrations(id) ON DELETE NO ACTION,
  purpose_approval_id uuid NOT NULL,
  content_ref text NOT NULL,
  channel text NOT NULL,
  intent_id text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT alumni_event_thanks_intent_key UNIQUE (tenant_id, intent_id)
);

CREATE INDEX IF NOT EXISTS idx_alumni_event_thanks_scope ON public.alumni_event_thanks (tenant_id, organization_id);

CREATE TABLE IF NOT EXISTS public.alumni_event_thanks_dispatches (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE NO ACTION,
  thanks_id uuid NOT NULL REFERENCES public.alumni_event_thanks(id) ON DELETE NO ACTION,
  dispatcher_id uuid NOT NULL,
  delivery_identity uuid NOT NULL DEFAULT gen_random_uuid(),
  delivery_state text NOT NULL DEFAULT 'PENDING',
  intent_id text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT alumni_event_thanks_dispatches_thanks_key UNIQUE (thanks_id),
  CONSTRAINT alumni_event_thanks_dispatches_delivery_key UNIQUE (delivery_identity),
  CONSTRAINT alumni_event_thanks_dispatches_intent_key UNIQUE (tenant_id, intent_id),
  CONSTRAINT alumni_event_thanks_dispatches_state_check CHECK (delivery_state IN ('PENDING', 'SENT', 'FAILED'))
);

CREATE INDEX IF NOT EXISTS idx_alumni_event_thanks_dispatches_scope ON public.alumni_event_thanks_dispatches (tenant_id, organization_id);

-- One valid check-in item per participant and event version; corrections append.
CREATE UNIQUE INDEX IF NOT EXISTS alumni_event_ops_check_ins_one_valid
  ON public.alumni_event_ops_check_ins (tenant_id, event_id, event_version, participant_id)
  WHERE corrects_id IS NULL;
-- One open feedback grant per participant, event and purpose.
CREATE UNIQUE INDEX IF NOT EXISTS alumni_event_feedback_grants_one_open
  ON public.alumni_event_feedback_grants (tenant_id, event_id, participant_id, purpose)
  WHERE withdrawn_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_alumni_fund_allocations_settlement
  ON public.alumni_fund_allocations (tenant_id, settlement_id);

-- FR-006: the allocation currency equals the fund currency and the settlement
-- currency, enforced in the database, and allocations are append-only.
CREATE OR REPLACE FUNCTION public.bpb_alumni_fund_allocation_guard()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF TG_OP <> 'INSERT' THEN
    RAISE EXCEPTION 'alumni_fund_allocations is append-only' USING ERRCODE = '55000';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.restricted_funds f
    WHERE f.id = NEW.fund_id AND f.tenant_id = NEW.tenant_id
      AND f.organization_id = NEW.organization_id AND f.currency = NEW.currency
  ) THEN
    RAISE EXCEPTION 'fund currency or scope mismatch' USING ERRCODE = '23514';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.payments p
    WHERE p.id = NEW.settlement_id AND p.tenant_id = NEW.tenant_id
      AND p.organization_id = NEW.organization_id AND p.currency = NEW.currency
  ) THEN
    RAISE EXCEPTION 'settlement currency or scope mismatch' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.bpb_alumni_fund_allocation_guard() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS alumni_fund_allocations_guard ON public.alumni_fund_allocations;
CREATE TRIGGER alumni_fund_allocations_guard
  BEFORE INSERT OR UPDATE OR DELETE ON public.alumni_fund_allocations
  FOR EACH ROW EXECUTE FUNCTION public.bpb_alumni_fund_allocation_guard();

-- Evidence, decisions and check-ins are append-only facts.
CREATE OR REPLACE FUNCTION public.bpb_alumni_append_only_reject()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  RAISE EXCEPTION '% is append-only', TG_TABLE_NAME USING ERRCODE = '55000';
END;
$$;
REVOKE ALL ON FUNCTION public.bpb_alumni_append_only_reject() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS alumni_event_ops_check_ins_append_only ON public.alumni_event_ops_check_ins;
CREATE TRIGGER alumni_event_ops_check_ins_append_only
  BEFORE UPDATE OR DELETE ON public.alumni_event_ops_check_ins
  FOR EACH ROW EXECUTE FUNCTION public.bpb_alumni_append_only_reject();

DROP TRIGGER IF EXISTS alumni_event_ops_attendance_decisions_append_only ON public.alumni_event_ops_attendance_decisions;
CREATE TRIGGER alumni_event_ops_attendance_decisions_append_only
  BEFORE UPDATE OR DELETE ON public.alumni_event_ops_attendance_decisions
  FOR EACH ROW EXECUTE FUNCTION public.bpb_alumni_append_only_reject();

DROP TRIGGER IF EXISTS alumni_service_completion_evidence_append_only ON public.alumni_service_completion_evidence;
CREATE TRIGGER alumni_service_completion_evidence_append_only
  BEFORE UPDATE OR DELETE ON public.alumni_service_completion_evidence
  FOR EACH ROW EXECUTE FUNCTION public.bpb_alumni_append_only_reject();

DROP TRIGGER IF EXISTS alumni_event_feedback_responses_append_only ON public.alumni_event_feedback_responses;
CREATE TRIGGER alumni_event_feedback_responses_append_only
  BEFORE UPDATE OR DELETE ON public.alumni_event_feedback_responses
  FOR EACH ROW EXECUTE FUNCTION public.bpb_alumni_append_only_reject();


-- RLS on every new table; deny-direct to client roles (static statements).

ALTER TABLE public.alumni_eligibility ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.alumni_eligibility FROM anon, authenticated;
DROP POLICY IF EXISTS alumni_eligibility_deny_direct ON public.alumni_eligibility;
CREATE POLICY alumni_eligibility_deny_direct ON public.alumni_eligibility
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

ALTER TABLE public.alumni_identity_bindings ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.alumni_identity_bindings FROM anon, authenticated;
DROP POLICY IF EXISTS alumni_identity_bindings_deny_direct ON public.alumni_identity_bindings;
CREATE POLICY alumni_identity_bindings_deny_direct ON public.alumni_identity_bindings
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

ALTER TABLE public.alumni_invitations ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.alumni_invitations FROM anon, authenticated;
DROP POLICY IF EXISTS alumni_invitations_deny_direct ON public.alumni_invitations;
CREATE POLICY alumni_invitations_deny_direct ON public.alumni_invitations
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

ALTER TABLE public.restricted_funds ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.restricted_funds FROM anon, authenticated;
DROP POLICY IF EXISTS restricted_funds_deny_direct ON public.restricted_funds;
CREATE POLICY restricted_funds_deny_direct ON public.restricted_funds
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

ALTER TABLE public.alumni_fund_allocations ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.alumni_fund_allocations FROM anon, authenticated;
DROP POLICY IF EXISTS alumni_fund_allocations_deny_direct ON public.alumni_fund_allocations;
CREATE POLICY alumni_fund_allocations_deny_direct ON public.alumni_fund_allocations
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

ALTER TABLE public.alumni_service_acceptances ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.alumni_service_acceptances FROM anon, authenticated;
DROP POLICY IF EXISTS alumni_service_acceptances_deny_direct ON public.alumni_service_acceptances;
CREATE POLICY alumni_service_acceptances_deny_direct ON public.alumni_service_acceptances
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

ALTER TABLE public.alumni_service_schedules ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.alumni_service_schedules FROM anon, authenticated;
DROP POLICY IF EXISTS alumni_service_schedules_deny_direct ON public.alumni_service_schedules;
CREATE POLICY alumni_service_schedules_deny_direct ON public.alumni_service_schedules
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

ALTER TABLE public.alumni_service_completion_evidence ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.alumni_service_completion_evidence FROM anon, authenticated;
DROP POLICY IF EXISTS alumni_service_completion_evidence_deny_direct ON public.alumni_service_completion_evidence;
CREATE POLICY alumni_service_completion_evidence_deny_direct ON public.alumni_service_completion_evidence
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

ALTER TABLE public.alumni_event_publications ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.alumni_event_publications FROM anon, authenticated;
DROP POLICY IF EXISTS alumni_event_publications_deny_direct ON public.alumni_event_publications;
CREATE POLICY alumni_event_publications_deny_direct ON public.alumni_event_publications
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

ALTER TABLE public.alumni_event_invitations ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.alumni_event_invitations FROM anon, authenticated;
DROP POLICY IF EXISTS alumni_event_invitations_deny_direct ON public.alumni_event_invitations;
CREATE POLICY alumni_event_invitations_deny_direct ON public.alumni_event_invitations
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

ALTER TABLE public.alumni_event_ops_check_ins ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.alumni_event_ops_check_ins FROM anon, authenticated;
DROP POLICY IF EXISTS alumni_event_ops_check_ins_deny_direct ON public.alumni_event_ops_check_ins;
CREATE POLICY alumni_event_ops_check_ins_deny_direct ON public.alumni_event_ops_check_ins
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

ALTER TABLE public.alumni_event_ops_attendance_decisions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.alumni_event_ops_attendance_decisions FROM anon, authenticated;
DROP POLICY IF EXISTS alumni_event_ops_attendance_decisions_deny_direct ON public.alumni_event_ops_attendance_decisions;
CREATE POLICY alumni_event_ops_attendance_decisions_deny_direct ON public.alumni_event_ops_attendance_decisions
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

ALTER TABLE public.alumni_event_media_versions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.alumni_event_media_versions FROM anon, authenticated;
DROP POLICY IF EXISTS alumni_event_media_versions_deny_direct ON public.alumni_event_media_versions;
CREATE POLICY alumni_event_media_versions_deny_direct ON public.alumni_event_media_versions
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

ALTER TABLE public.alumni_event_feedback_grants ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.alumni_event_feedback_grants FROM anon, authenticated;
DROP POLICY IF EXISTS alumni_event_feedback_grants_deny_direct ON public.alumni_event_feedback_grants;
CREATE POLICY alumni_event_feedback_grants_deny_direct ON public.alumni_event_feedback_grants
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

ALTER TABLE public.alumni_event_feedback_responses ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.alumni_event_feedback_responses FROM anon, authenticated;
DROP POLICY IF EXISTS alumni_event_feedback_responses_deny_direct ON public.alumni_event_feedback_responses;
CREATE POLICY alumni_event_feedback_responses_deny_direct ON public.alumni_event_feedback_responses
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

ALTER TABLE public.alumni_event_thanks ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.alumni_event_thanks FROM anon, authenticated;
DROP POLICY IF EXISTS alumni_event_thanks_deny_direct ON public.alumni_event_thanks;
CREATE POLICY alumni_event_thanks_deny_direct ON public.alumni_event_thanks
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

ALTER TABLE public.alumni_event_thanks_dispatches ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.alumni_event_thanks_dispatches FROM anon, authenticated;
DROP POLICY IF EXISTS alumni_event_thanks_dispatches_deny_direct ON public.alumni_event_thanks_dispatches;
CREATE POLICY alumni_event_thanks_dispatches_deny_direct ON public.alumni_event_thanks_dispatches
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);


COMMIT;
