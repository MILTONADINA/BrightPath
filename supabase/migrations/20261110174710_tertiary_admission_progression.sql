-- BPB-TERTIARY-ADMISSION-PROGRESSION (feature 84): policy-bound tertiary admission,
-- enrolment identity, progression, deferral, clearance, award, ceremony, certificate and
-- alumni-invitation records. Every table is tenant- AND school-leaf-scoped (tenant_id +
-- organization_id), has RLS enabled with a static deny-direct policy (the backend reaches it
-- through service_role only), and the decision/award/certificate tables are append-only.
BEGIN;

CREATE OR REPLACE FUNCTION public.bp_tertiary_append_only_guard()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog, public
AS $$
BEGIN
  RAISE EXCEPTION 'tertiary record % is append-only', TG_TABLE_NAME
    USING ERRCODE = 'restrict_violation';
END;
$$;

CREATE TABLE IF NOT EXISTS public.tertiary_policy_versions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL,
  policy_kind text NOT NULL CHECK (policy_kind IN ('qualification','programme','grading','award','fee','accommodation','examination','waitlist','standing','deferral','clearance','admission_number_format','alumni_invitation')),
  version_no integer NOT NULL CHECK (version_no >= 1),
  status text NOT NULL CHECK (status IN ('published','superseded')),
  body jsonb NOT NULL,
  published_by uuid NOT NULL,
  intent_id text NOT NULL CHECK (btrim(intent_id) <> '' AND char_length(intent_id) <= 128),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT tertiary_policy_versions_scope_key UNIQUE (tenant_id, organization_id, id),
  CONSTRAINT tertiary_policy_versions_org_fk FOREIGN KEY (organization_id, tenant_id)
    REFERENCES public.organizations (id, tenant_id) ON DELETE RESTRICT,
  CONSTRAINT tertiary_policy_versions_kind_version_key UNIQUE (tenant_id, organization_id, policy_kind, version_no),
  CONSTRAINT tertiary_policy_versions_intent_key UNIQUE (tenant_id, intent_id)
);

CREATE UNIQUE INDEX IF NOT EXISTS tertiary_policy_versions_one_published
  ON public.tertiary_policy_versions (tenant_id, organization_id, policy_kind) WHERE status = 'published';

ALTER TABLE public.tertiary_policy_versions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS tertiary_policy_versions_deny_direct ON public.tertiary_policy_versions;
CREATE POLICY tertiary_policy_versions_deny_direct ON public.tertiary_policy_versions
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

CREATE TABLE IF NOT EXISTS public.tertiary_programme_offerings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL,
  programme_ref text NOT NULL CHECK (btrim(programme_ref) <> '' AND char_length(programme_ref) <= 128),
  title text NOT NULL CHECK (btrim(title) <> '' AND char_length(title) <= 200),
  audience text NOT NULL CHECK (btrim(audience) <> '' AND char_length(audience) <= 64),
  published_from timestamptz NOT NULL,
  published_to timestamptz,
  status text NOT NULL CHECK (status IN ('published','withdrawn')),
  published_by uuid NOT NULL,
  intent_id text NOT NULL CHECK (btrim(intent_id) <> '' AND char_length(intent_id) <= 128),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT tertiary_programme_offerings_scope_key UNIQUE (tenant_id, organization_id, id),
  CONSTRAINT tertiary_programme_offerings_org_fk FOREIGN KEY (organization_id, tenant_id)
    REFERENCES public.organizations (id, tenant_id) ON DELETE RESTRICT,
  CONSTRAINT tertiary_programme_offerings_intent_key UNIQUE (tenant_id, intent_id),
  CONSTRAINT tertiary_programme_offerings_interval CHECK (published_to IS NULL OR published_to > published_from)
);

ALTER TABLE public.tertiary_programme_offerings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS tertiary_programme_offerings_deny_direct ON public.tertiary_programme_offerings;
CREATE POLICY tertiary_programme_offerings_deny_direct ON public.tertiary_programme_offerings
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

CREATE TABLE IF NOT EXISTS public.tertiary_admission_cases (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL,
  offering_id uuid NOT NULL,
  applicant_ref text NOT NULL CHECK (btrim(applicant_ref) <> '' AND char_length(applicant_ref) <= 128),
  applicant_user_id uuid,
  declared_conflict_user_ids uuid[] NOT NULL DEFAULT '{}',
  status text NOT NULL CHECK (status IN ('SUBMITTED','UNDER_REVIEW','EVIDENCE_REQUESTED','OFFERED','WAITLISTED','REFUSED','OFFER_ACCEPTED','OFFER_DECLINED','EXPIRED')),
  version integer NOT NULL DEFAULT 1 CHECK (version >= 1),
  evidence jsonb NOT NULL,
  evidence_status text NOT NULL DEFAULT 'VALID' CHECK (evidence_status IN ('VALID','INVALIDATED','CORRECTION_RAISED')),
  submitted_by uuid NOT NULL,
  intent_id text NOT NULL CHECK (btrim(intent_id) <> '' AND char_length(intent_id) <= 128),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT tertiary_admission_cases_scope_key UNIQUE (tenant_id, organization_id, id),
  CONSTRAINT tertiary_admission_cases_org_fk FOREIGN KEY (organization_id, tenant_id)
    REFERENCES public.organizations (id, tenant_id) ON DELETE RESTRICT,
  CONSTRAINT tertiary_admission_cases_offering_id_fk FOREIGN KEY (tenant_id, organization_id, offering_id)
    REFERENCES public.tertiary_programme_offerings (tenant_id, organization_id, id) ON DELETE RESTRICT,
  CONSTRAINT tertiary_admission_cases_intent_key UNIQUE (tenant_id, intent_id)
);

ALTER TABLE public.tertiary_admission_cases ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS tertiary_admission_cases_deny_direct ON public.tertiary_admission_cases;
CREATE POLICY tertiary_admission_cases_deny_direct ON public.tertiary_admission_cases
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

CREATE TABLE IF NOT EXISTS public.tertiary_admission_decisions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL,
  case_id uuid NOT NULL,
  base_version integer NOT NULL CHECK (base_version >= 1),
  outcome text NOT NULL CHECK (outcome IN ('OFFER','REFUSE','REQUEST_EVIDENCE','WAITLIST')),
  reason text NOT NULL CHECK (btrim(reason) <> '' AND char_length(reason) <= 2000),
  criteria_version_id uuid NOT NULL,
  reviewer_id uuid NOT NULL,
  conflict_receipt jsonb NOT NULL,
  notice_ref text NOT NULL,
  appeal_until timestamptz NOT NULL,
  offer_expires_at timestamptz,
  intent_id text NOT NULL CHECK (btrim(intent_id) <> '' AND char_length(intent_id) <= 128),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT tertiary_admission_decisions_scope_key UNIQUE (tenant_id, organization_id, id),
  CONSTRAINT tertiary_admission_decisions_org_fk FOREIGN KEY (organization_id, tenant_id)
    REFERENCES public.organizations (id, tenant_id) ON DELETE RESTRICT,
  CONSTRAINT tertiary_admission_decisions_case_id_fk FOREIGN KEY (tenant_id, organization_id, case_id)
    REFERENCES public.tertiary_admission_cases (tenant_id, organization_id, id) ON DELETE RESTRICT,
  CONSTRAINT tertiary_admission_decisions_criteria_version_id_fk FOREIGN KEY (tenant_id, organization_id, criteria_version_id)
    REFERENCES public.tertiary_policy_versions (tenant_id, organization_id, id) ON DELETE RESTRICT,
  CONSTRAINT tertiary_admission_decisions_intent_key UNIQUE (tenant_id, intent_id),
  CONSTRAINT tertiary_admission_decisions_base_key UNIQUE (tenant_id, organization_id, case_id, base_version)
);

ALTER TABLE public.tertiary_admission_decisions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS tertiary_admission_decisions_deny_direct ON public.tertiary_admission_decisions;
CREATE POLICY tertiary_admission_decisions_deny_direct ON public.tertiary_admission_decisions
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

DROP TRIGGER IF EXISTS tertiary_admission_decisions_append_only ON public.tertiary_admission_decisions;
CREATE TRIGGER tertiary_admission_decisions_append_only
  BEFORE UPDATE OR DELETE ON public.tertiary_admission_decisions
  FOR EACH ROW EXECUTE FUNCTION public.bp_tertiary_append_only_guard();

DROP TRIGGER IF EXISTS tertiary_admission_decisions_no_truncate ON public.tertiary_admission_decisions;
CREATE TRIGGER tertiary_admission_decisions_no_truncate
  BEFORE TRUNCATE ON public.tertiary_admission_decisions
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_tertiary_append_only_guard();

CREATE TABLE IF NOT EXISTS public.tertiary_offer_responses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL,
  decision_id uuid NOT NULL,
  case_id uuid NOT NULL,
  response text NOT NULL CHECK (response IN ('ACCEPT','DECLINE','REQUEST_CORRECTION')),
  note text CHECK (note IS NULL OR char_length(note) <= 1000),
  responded_by text NOT NULL,
  intent_id text NOT NULL CHECK (btrim(intent_id) <> '' AND char_length(intent_id) <= 128),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT tertiary_offer_responses_scope_key UNIQUE (tenant_id, organization_id, id),
  CONSTRAINT tertiary_offer_responses_org_fk FOREIGN KEY (organization_id, tenant_id)
    REFERENCES public.organizations (id, tenant_id) ON DELETE RESTRICT,
  CONSTRAINT tertiary_offer_responses_decision_id_fk FOREIGN KEY (tenant_id, organization_id, decision_id)
    REFERENCES public.tertiary_admission_decisions (tenant_id, organization_id, id) ON DELETE RESTRICT,
  CONSTRAINT tertiary_offer_responses_case_id_fk FOREIGN KEY (tenant_id, organization_id, case_id)
    REFERENCES public.tertiary_admission_cases (tenant_id, organization_id, id) ON DELETE RESTRICT,
  CONSTRAINT tertiary_offer_responses_intent_key UNIQUE (tenant_id, intent_id),
  CONSTRAINT tertiary_offer_responses_decision_key UNIQUE (tenant_id, organization_id, decision_id)
);

ALTER TABLE public.tertiary_offer_responses ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS tertiary_offer_responses_deny_direct ON public.tertiary_offer_responses;
CREATE POLICY tertiary_offer_responses_deny_direct ON public.tertiary_offer_responses
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

DROP TRIGGER IF EXISTS tertiary_offer_responses_append_only ON public.tertiary_offer_responses;
CREATE TRIGGER tertiary_offer_responses_append_only
  BEFORE UPDATE OR DELETE ON public.tertiary_offer_responses
  FOR EACH ROW EXECUTE FUNCTION public.bp_tertiary_append_only_guard();

DROP TRIGGER IF EXISTS tertiary_offer_responses_no_truncate ON public.tertiary_offer_responses;
CREATE TRIGGER tertiary_offer_responses_no_truncate
  BEFORE TRUNCATE ON public.tertiary_offer_responses
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_tertiary_append_only_guard();

CREATE TABLE IF NOT EXISTS public.tertiary_equivalency_decisions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL,
  case_id uuid NOT NULL,
  version_no integer NOT NULL CHECK (version_no >= 1),
  credential_hash text NOT NULL CHECK (credential_hash ~ '^[0-9a-f]{64}$'),
  credential_state text NOT NULL CHECK (credential_state IN ('VERIFIED','STALE','DISPUTED','SUBSTITUTED')),
  criteria_version_id uuid NOT NULL,
  outcome text NOT NULL CHECK (outcome IN ('EQUIVALENT','PENDING','REFUSED')),
  safe_reason text NOT NULL CHECK (btrim(safe_reason) <> '' AND char_length(safe_reason) <= 500),
  evaluator_id uuid NOT NULL,
  supersedes_id uuid,
  intent_id text NOT NULL CHECK (btrim(intent_id) <> '' AND char_length(intent_id) <= 128),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT tertiary_equivalency_decisions_scope_key UNIQUE (tenant_id, organization_id, id),
  CONSTRAINT tertiary_equivalency_decisions_org_fk FOREIGN KEY (organization_id, tenant_id)
    REFERENCES public.organizations (id, tenant_id) ON DELETE RESTRICT,
  CONSTRAINT tertiary_equivalency_decisions_case_id_fk FOREIGN KEY (tenant_id, organization_id, case_id)
    REFERENCES public.tertiary_admission_cases (tenant_id, organization_id, id) ON DELETE RESTRICT,
  CONSTRAINT tertiary_equivalency_decisions_criteria_version_id_fk FOREIGN KEY (tenant_id, organization_id, criteria_version_id)
    REFERENCES public.tertiary_policy_versions (tenant_id, organization_id, id) ON DELETE RESTRICT,
  CONSTRAINT tertiary_equivalency_decisions_intent_key UNIQUE (tenant_id, intent_id),
  CONSTRAINT tertiary_equivalency_decisions_version_key UNIQUE (tenant_id, organization_id, case_id, version_no)
);

ALTER TABLE public.tertiary_equivalency_decisions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS tertiary_equivalency_decisions_deny_direct ON public.tertiary_equivalency_decisions;
CREATE POLICY tertiary_equivalency_decisions_deny_direct ON public.tertiary_equivalency_decisions
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

DROP TRIGGER IF EXISTS tertiary_equivalency_decisions_append_only ON public.tertiary_equivalency_decisions;
CREATE TRIGGER tertiary_equivalency_decisions_append_only
  BEFORE UPDATE OR DELETE ON public.tertiary_equivalency_decisions
  FOR EACH ROW EXECUTE FUNCTION public.bp_tertiary_append_only_guard();

DROP TRIGGER IF EXISTS tertiary_equivalency_decisions_no_truncate ON public.tertiary_equivalency_decisions;
CREATE TRIGGER tertiary_equivalency_decisions_no_truncate
  BEFORE TRUNCATE ON public.tertiary_equivalency_decisions
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_tertiary_append_only_guard();

CREATE TABLE IF NOT EXISTS public.tertiary_admission_waitlist_positions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL,
  offering_id uuid NOT NULL,
  case_id uuid NOT NULL,
  priority_rank integer NOT NULL CHECK (priority_rank >= 1),
  policy_version_id uuid NOT NULL,
  state text NOT NULL CHECK (state IN ('WAITING','OFFERED','ENROLLED','WITHDRAWN')),
  intent_id text NOT NULL CHECK (btrim(intent_id) <> '' AND char_length(intent_id) <= 128),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT tertiary_admission_waitlist_positions_scope_key UNIQUE (tenant_id, organization_id, id),
  CONSTRAINT tertiary_admission_waitlist_positions_org_fk FOREIGN KEY (organization_id, tenant_id)
    REFERENCES public.organizations (id, tenant_id) ON DELETE RESTRICT,
  CONSTRAINT tertiary_admission_waitlist_positions_offering_id_fk FOREIGN KEY (tenant_id, organization_id, offering_id)
    REFERENCES public.tertiary_programme_offerings (tenant_id, organization_id, id) ON DELETE RESTRICT,
  CONSTRAINT tertiary_admission_waitlist_positions_case_id_fk FOREIGN KEY (tenant_id, organization_id, case_id)
    REFERENCES public.tertiary_admission_cases (tenant_id, organization_id, id) ON DELETE RESTRICT,
  CONSTRAINT tertiary_admission_waitlist_positions_policy_version_id_fk FOREIGN KEY (tenant_id, organization_id, policy_version_id)
    REFERENCES public.tertiary_policy_versions (tenant_id, organization_id, id) ON DELETE RESTRICT,
  CONSTRAINT tertiary_admission_waitlist_positions_intent_key UNIQUE (tenant_id, intent_id),
  CONSTRAINT tertiary_admission_waitlist_positions_case_key UNIQUE (tenant_id, organization_id, offering_id, case_id),
  CONSTRAINT tertiary_admission_waitlist_positions_rank_key UNIQUE (tenant_id, organization_id, offering_id, priority_rank)
);

ALTER TABLE public.tertiary_admission_waitlist_positions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS tertiary_admission_waitlist_positions_deny_direct ON public.tertiary_admission_waitlist_positions;
CREATE POLICY tertiary_admission_waitlist_positions_deny_direct ON public.tertiary_admission_waitlist_positions
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

CREATE TABLE IF NOT EXISTS public.tertiary_admission_waitlist_offers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL,
  offering_id uuid NOT NULL,
  position_id uuid NOT NULL,
  release_ref text NOT NULL CHECK (btrim(release_ref) <> '' AND char_length(release_ref) <= 128),
  policy_version_id uuid NOT NULL,
  state text NOT NULL CHECK (state IN ('CURRENT','ACCEPTED','DECLINED','EXPIRED')),
  expires_at timestamptz NOT NULL,
  response_history jsonb NOT NULL DEFAULT '[]',
  intent_id text NOT NULL CHECK (btrim(intent_id) <> '' AND char_length(intent_id) <= 128),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT tertiary_admission_waitlist_offers_scope_key UNIQUE (tenant_id, organization_id, id),
  CONSTRAINT tertiary_admission_waitlist_offers_org_fk FOREIGN KEY (organization_id, tenant_id)
    REFERENCES public.organizations (id, tenant_id) ON DELETE RESTRICT,
  CONSTRAINT tertiary_admission_waitlist_offers_offering_id_fk FOREIGN KEY (tenant_id, organization_id, offering_id)
    REFERENCES public.tertiary_programme_offerings (tenant_id, organization_id, id) ON DELETE RESTRICT,
  CONSTRAINT tertiary_admission_waitlist_offers_position_id_fk FOREIGN KEY (tenant_id, organization_id, position_id)
    REFERENCES public.tertiary_admission_waitlist_positions (tenant_id, organization_id, id) ON DELETE RESTRICT,
  CONSTRAINT tertiary_admission_waitlist_offers_policy_version_id_fk FOREIGN KEY (tenant_id, organization_id, policy_version_id)
    REFERENCES public.tertiary_policy_versions (tenant_id, organization_id, id) ON DELETE RESTRICT,
  CONSTRAINT tertiary_admission_waitlist_offers_intent_key UNIQUE (tenant_id, intent_id)
);

CREATE UNIQUE INDEX IF NOT EXISTS tertiary_admission_waitlist_offers_one_current_per_place
  ON public.tertiary_admission_waitlist_offers (tenant_id, organization_id, release_ref) WHERE state = 'CURRENT';

ALTER TABLE public.tertiary_admission_waitlist_offers ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS tertiary_admission_waitlist_offers_deny_direct ON public.tertiary_admission_waitlist_offers;
CREATE POLICY tertiary_admission_waitlist_offers_deny_direct ON public.tertiary_admission_waitlist_offers
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

CREATE TABLE IF NOT EXISTS public.tertiary_enrolments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL,
  case_id uuid NOT NULL,
  learner_ref text NOT NULL CHECK (btrim(learner_ref) <> '' AND char_length(learner_ref) <= 128),
  state text NOT NULL CHECK (state IN ('COMMITTED')),
  enrolled_by uuid NOT NULL,
  intent_id text NOT NULL CHECK (btrim(intent_id) <> '' AND char_length(intent_id) <= 128),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT tertiary_enrolments_scope_key UNIQUE (tenant_id, organization_id, id),
  CONSTRAINT tertiary_enrolments_org_fk FOREIGN KEY (organization_id, tenant_id)
    REFERENCES public.organizations (id, tenant_id) ON DELETE RESTRICT,
  CONSTRAINT tertiary_enrolments_case_id_fk FOREIGN KEY (tenant_id, organization_id, case_id)
    REFERENCES public.tertiary_admission_cases (tenant_id, organization_id, id) ON DELETE RESTRICT,
  CONSTRAINT tertiary_enrolments_intent_key UNIQUE (tenant_id, intent_id),
  CONSTRAINT tertiary_enrolments_case_key UNIQUE (tenant_id, organization_id, case_id)
);

ALTER TABLE public.tertiary_enrolments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS tertiary_enrolments_deny_direct ON public.tertiary_enrolments;
CREATE POLICY tertiary_enrolments_deny_direct ON public.tertiary_enrolments
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

DROP TRIGGER IF EXISTS tertiary_enrolments_append_only ON public.tertiary_enrolments;
CREATE TRIGGER tertiary_enrolments_append_only
  BEFORE UPDATE OR DELETE ON public.tertiary_enrolments
  FOR EACH ROW EXECUTE FUNCTION public.bp_tertiary_append_only_guard();

DROP TRIGGER IF EXISTS tertiary_enrolments_no_truncate ON public.tertiary_enrolments;
CREATE TRIGGER tertiary_enrolments_no_truncate
  BEFORE TRUNCATE ON public.tertiary_enrolments
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_tertiary_append_only_guard();

CREATE TABLE IF NOT EXISTS public.tertiary_admission_sequences (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL,
  format_version text NOT NULL CHECK (btrim(format_version) <> ''),
  next_value integer NOT NULL DEFAULT 1 CHECK (next_value >= 1),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT tertiary_admission_sequences_scope_key UNIQUE (tenant_id, organization_id, id),
  CONSTRAINT tertiary_admission_sequences_org_fk FOREIGN KEY (organization_id, tenant_id)
    REFERENCES public.organizations (id, tenant_id) ON DELETE RESTRICT,
  CONSTRAINT tertiary_admission_sequences_format_key UNIQUE (tenant_id, organization_id, format_version)
);

ALTER TABLE public.tertiary_admission_sequences ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS tertiary_admission_sequences_deny_direct ON public.tertiary_admission_sequences;
CREATE POLICY tertiary_admission_sequences_deny_direct ON public.tertiary_admission_sequences
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

CREATE TABLE IF NOT EXISTS public.tertiary_admission_identifiers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL,
  enrolment_id uuid NOT NULL,
  format_version text NOT NULL,
  sequence_value integer NOT NULL CHECK (sequence_value >= 1),
  admission_number text NOT NULL CHECK (btrim(admission_number) <> '' AND char_length(admission_number) <= 64),
  allocated_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT tertiary_admission_identifiers_scope_key UNIQUE (tenant_id, organization_id, id),
  CONSTRAINT tertiary_admission_identifiers_org_fk FOREIGN KEY (organization_id, tenant_id)
    REFERENCES public.organizations (id, tenant_id) ON DELETE RESTRICT,
  CONSTRAINT tertiary_admission_identifiers_enrolment_id_fk FOREIGN KEY (tenant_id, organization_id, enrolment_id)
    REFERENCES public.tertiary_enrolments (tenant_id, organization_id, id) ON DELETE RESTRICT,
  CONSTRAINT tertiary_admission_identifiers_enrolment_key UNIQUE (tenant_id, organization_id, enrolment_id),
  CONSTRAINT tertiary_admission_identifiers_number_key UNIQUE (tenant_id, organization_id, admission_number),
  CONSTRAINT tertiary_admission_identifiers_sequence_key UNIQUE (tenant_id, organization_id, format_version, sequence_value)
);

ALTER TABLE public.tertiary_admission_identifiers ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS tertiary_admission_identifiers_deny_direct ON public.tertiary_admission_identifiers;
CREATE POLICY tertiary_admission_identifiers_deny_direct ON public.tertiary_admission_identifiers
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

DROP TRIGGER IF EXISTS tertiary_admission_identifiers_append_only ON public.tertiary_admission_identifiers;
CREATE TRIGGER tertiary_admission_identifiers_append_only
  BEFORE UPDATE OR DELETE ON public.tertiary_admission_identifiers
  FOR EACH ROW EXECUTE FUNCTION public.bp_tertiary_append_only_guard();

DROP TRIGGER IF EXISTS tertiary_admission_identifiers_no_truncate ON public.tertiary_admission_identifiers;
CREATE TRIGGER tertiary_admission_identifiers_no_truncate
  BEFORE TRUNCATE ON public.tertiary_admission_identifiers
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_tertiary_append_only_guard();

CREATE TABLE IF NOT EXISTS public.tertiary_progression_decisions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL,
  learner_ref text NOT NULL CHECK (btrim(learner_ref) <> '' AND char_length(learner_ref) <= 128),
  kind text NOT NULL CHECK (kind IN ('STANDING','PROBATION','DISCONTINUATION')),
  outcome_code text NOT NULL CHECK (btrim(outcome_code) <> '' AND char_length(outcome_code) <= 64),
  rule_version_id uuid NOT NULL,
  calculation_version text NOT NULL,
  evidence jsonb NOT NULL,
  reason text NOT NULL CHECK (btrim(reason) <> '' AND char_length(reason) <= 2000),
  decided_by uuid NOT NULL,
  support_start date,
  support_end date,
  notice_ref text NOT NULL,
  appeal_until timestamptz NOT NULL,
  version_no integer NOT NULL CHECK (version_no >= 1),
  supersedes_id uuid,
  intent_id text NOT NULL CHECK (btrim(intent_id) <> '' AND char_length(intent_id) <= 128),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT tertiary_progression_decisions_scope_key UNIQUE (tenant_id, organization_id, id),
  CONSTRAINT tertiary_progression_decisions_org_fk FOREIGN KEY (organization_id, tenant_id)
    REFERENCES public.organizations (id, tenant_id) ON DELETE RESTRICT,
  CONSTRAINT tertiary_progression_decisions_rule_version_id_fk FOREIGN KEY (tenant_id, organization_id, rule_version_id)
    REFERENCES public.tertiary_policy_versions (tenant_id, organization_id, id) ON DELETE RESTRICT,
  CONSTRAINT tertiary_progression_decisions_intent_key UNIQUE (tenant_id, intent_id),
  CONSTRAINT tertiary_progression_decisions_version_key UNIQUE (tenant_id, organization_id, learner_ref, kind, version_no)
);

ALTER TABLE public.tertiary_progression_decisions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS tertiary_progression_decisions_deny_direct ON public.tertiary_progression_decisions;
CREATE POLICY tertiary_progression_decisions_deny_direct ON public.tertiary_progression_decisions
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

DROP TRIGGER IF EXISTS tertiary_progression_decisions_append_only ON public.tertiary_progression_decisions;
CREATE TRIGGER tertiary_progression_decisions_append_only
  BEFORE UPDATE OR DELETE ON public.tertiary_progression_decisions
  FOR EACH ROW EXECUTE FUNCTION public.bp_tertiary_append_only_guard();

DROP TRIGGER IF EXISTS tertiary_progression_decisions_no_truncate ON public.tertiary_progression_decisions;
CREATE TRIGGER tertiary_progression_decisions_no_truncate
  BEFORE TRUNCATE ON public.tertiary_progression_decisions
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_tertiary_append_only_guard();

CREATE TABLE IF NOT EXISTS public.tertiary_deferral_decisions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL,
  learner_ref text NOT NULL CHECK (btrim(learner_ref) <> '' AND char_length(learner_ref) <= 128),
  kind text NOT NULL CHECK (kind IN ('DEFERRAL','REINSTATEMENT')),
  outcome text NOT NULL CHECK (outcome IN ('APPROVED','REFUSED')),
  offering_id uuid NOT NULL,
  policy_version_id uuid NOT NULL,
  effective_from date NOT NULL,
  effective_to date,
  consequences jsonb NOT NULL,
  revalidation jsonb,
  notice_ref text NOT NULL,
  appeal_until timestamptz NOT NULL,
  decided_by uuid NOT NULL,
  requested_at timestamptz NOT NULL,
  version_no integer NOT NULL CHECK (version_no >= 1),
  supersedes_id uuid,
  intent_id text NOT NULL CHECK (btrim(intent_id) <> '' AND char_length(intent_id) <= 128),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT tertiary_deferral_decisions_scope_key UNIQUE (tenant_id, organization_id, id),
  CONSTRAINT tertiary_deferral_decisions_org_fk FOREIGN KEY (organization_id, tenant_id)
    REFERENCES public.organizations (id, tenant_id) ON DELETE RESTRICT,
  CONSTRAINT tertiary_deferral_decisions_offering_id_fk FOREIGN KEY (tenant_id, organization_id, offering_id)
    REFERENCES public.tertiary_programme_offerings (tenant_id, organization_id, id) ON DELETE RESTRICT,
  CONSTRAINT tertiary_deferral_decisions_policy_version_id_fk FOREIGN KEY (tenant_id, organization_id, policy_version_id)
    REFERENCES public.tertiary_policy_versions (tenant_id, organization_id, id) ON DELETE RESTRICT,
  CONSTRAINT tertiary_deferral_decisions_intent_key UNIQUE (tenant_id, intent_id),
  CONSTRAINT tertiary_deferral_decisions_version_key UNIQUE (tenant_id, organization_id, learner_ref, version_no)
);

ALTER TABLE public.tertiary_deferral_decisions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS tertiary_deferral_decisions_deny_direct ON public.tertiary_deferral_decisions;
CREATE POLICY tertiary_deferral_decisions_deny_direct ON public.tertiary_deferral_decisions
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

DROP TRIGGER IF EXISTS tertiary_deferral_decisions_append_only ON public.tertiary_deferral_decisions;
CREATE TRIGGER tertiary_deferral_decisions_append_only
  BEFORE UPDATE OR DELETE ON public.tertiary_deferral_decisions
  FOR EACH ROW EXECUTE FUNCTION public.bp_tertiary_append_only_guard();

DROP TRIGGER IF EXISTS tertiary_deferral_decisions_no_truncate ON public.tertiary_deferral_decisions;
CREATE TRIGGER tertiary_deferral_decisions_no_truncate
  BEFORE TRUNCATE ON public.tertiary_deferral_decisions
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_tertiary_append_only_guard();

CREATE TABLE IF NOT EXISTS public.tertiary_deferral_reasons (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL,
  deferral_id uuid NOT NULL,
  reason_text text NOT NULL CHECK (btrim(reason_text) <> '' AND char_length(reason_text) <= 2000),
  evidence_ref text,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT tertiary_deferral_reasons_scope_key UNIQUE (tenant_id, organization_id, id),
  CONSTRAINT tertiary_deferral_reasons_org_fk FOREIGN KEY (organization_id, tenant_id)
    REFERENCES public.organizations (id, tenant_id) ON DELETE RESTRICT,
  CONSTRAINT tertiary_deferral_reasons_deferral_id_fk FOREIGN KEY (tenant_id, organization_id, deferral_id)
    REFERENCES public.tertiary_deferral_decisions (tenant_id, organization_id, id) ON DELETE RESTRICT,
  CONSTRAINT tertiary_deferral_reasons_deferral_key UNIQUE (tenant_id, organization_id, deferral_id)
);

ALTER TABLE public.tertiary_deferral_reasons ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS tertiary_deferral_reasons_deny_direct ON public.tertiary_deferral_reasons;
CREATE POLICY tertiary_deferral_reasons_deny_direct ON public.tertiary_deferral_reasons
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

DROP TRIGGER IF EXISTS tertiary_deferral_reasons_append_only ON public.tertiary_deferral_reasons;
CREATE TRIGGER tertiary_deferral_reasons_append_only
  BEFORE UPDATE OR DELETE ON public.tertiary_deferral_reasons
  FOR EACH ROW EXECUTE FUNCTION public.bp_tertiary_append_only_guard();

DROP TRIGGER IF EXISTS tertiary_deferral_reasons_no_truncate ON public.tertiary_deferral_reasons;
CREATE TRIGGER tertiary_deferral_reasons_no_truncate
  BEFORE TRUNCATE ON public.tertiary_deferral_reasons
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_tertiary_append_only_guard();

CREATE TABLE IF NOT EXISTS public.tertiary_clearances (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL,
  learner_ref text NOT NULL CHECK (btrim(learner_ref) <> '' AND char_length(learner_ref) <= 128),
  kind text NOT NULL CHECK (kind IN ('debt','library','accommodation','ceremony_logistics')),
  status text NOT NULL CHECK (status IN ('OPEN','CLEARED','RESTRICTED')),
  policy_version_id uuid,
  restriction_scope text,
  notice_ref text,
  appeal_until timestamptz,
  version_no integer NOT NULL CHECK (version_no >= 1),
  supersedes_id uuid,
  recorded_by uuid NOT NULL,
  intent_id text NOT NULL CHECK (btrim(intent_id) <> '' AND char_length(intent_id) <= 128),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT tertiary_clearances_scope_key UNIQUE (tenant_id, organization_id, id),
  CONSTRAINT tertiary_clearances_org_fk FOREIGN KEY (organization_id, tenant_id)
    REFERENCES public.organizations (id, tenant_id) ON DELETE RESTRICT,
  CONSTRAINT tertiary_clearances_intent_key UNIQUE (tenant_id, intent_id),
  CONSTRAINT tertiary_clearances_version_key UNIQUE (tenant_id, organization_id, learner_ref, kind, version_no),
  CONSTRAINT tertiary_clearances_restriction_receipt CHECK (status <> 'RESTRICTED' OR (policy_version_id IS NOT NULL AND restriction_scope IS NOT NULL AND notice_ref IS NOT NULL AND appeal_until IS NOT NULL))
);

ALTER TABLE public.tertiary_clearances ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS tertiary_clearances_deny_direct ON public.tertiary_clearances;
CREATE POLICY tertiary_clearances_deny_direct ON public.tertiary_clearances
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

DROP TRIGGER IF EXISTS tertiary_clearances_append_only ON public.tertiary_clearances;
CREATE TRIGGER tertiary_clearances_append_only
  BEFORE UPDATE OR DELETE ON public.tertiary_clearances
  FOR EACH ROW EXECUTE FUNCTION public.bp_tertiary_append_only_guard();

DROP TRIGGER IF EXISTS tertiary_clearances_no_truncate ON public.tertiary_clearances;
CREATE TRIGGER tertiary_clearances_no_truncate
  BEFORE TRUNCATE ON public.tertiary_clearances
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_tertiary_append_only_guard();

CREATE TABLE IF NOT EXISTS public.tertiary_award_classifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL,
  learner_ref text NOT NULL CHECK (btrim(learner_ref) <> '' AND char_length(learner_ref) <= 128),
  award_ref text NOT NULL CHECK (btrim(award_ref) <> '' AND char_length(award_ref) <= 128),
  policy_version_id uuid NOT NULL,
  scale_version text NOT NULL,
  rounding_version text NOT NULL,
  repeat_treatment text NOT NULL,
  final_score numeric(9,4) NOT NULL,
  class_code text NOT NULL,
  provenance jsonb NOT NULL,
  computed_by uuid NOT NULL,
  intent_id text NOT NULL CHECK (btrim(intent_id) <> '' AND char_length(intent_id) <= 128),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT tertiary_award_classifications_scope_key UNIQUE (tenant_id, organization_id, id),
  CONSTRAINT tertiary_award_classifications_org_fk FOREIGN KEY (organization_id, tenant_id)
    REFERENCES public.organizations (id, tenant_id) ON DELETE RESTRICT,
  CONSTRAINT tertiary_award_classifications_policy_version_id_fk FOREIGN KEY (tenant_id, organization_id, policy_version_id)
    REFERENCES public.tertiary_policy_versions (tenant_id, organization_id, id) ON DELETE RESTRICT,
  CONSTRAINT tertiary_award_classifications_intent_key UNIQUE (tenant_id, intent_id)
);

ALTER TABLE public.tertiary_award_classifications ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS tertiary_award_classifications_deny_direct ON public.tertiary_award_classifications;
CREATE POLICY tertiary_award_classifications_deny_direct ON public.tertiary_award_classifications
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

DROP TRIGGER IF EXISTS tertiary_award_classifications_append_only ON public.tertiary_award_classifications;
CREATE TRIGGER tertiary_award_classifications_append_only
  BEFORE UPDATE OR DELETE ON public.tertiary_award_classifications
  FOR EACH ROW EXECUTE FUNCTION public.bp_tertiary_append_only_guard();

DROP TRIGGER IF EXISTS tertiary_award_classifications_no_truncate ON public.tertiary_award_classifications;
CREATE TRIGGER tertiary_award_classifications_no_truncate
  BEFORE TRUNCATE ON public.tertiary_award_classifications
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_tertiary_append_only_guard();

CREATE TABLE IF NOT EXISTS public.tertiary_awards (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL,
  classification_id uuid NOT NULL,
  learner_ref text NOT NULL,
  award_ref text NOT NULL,
  audience text NOT NULL,
  version_no integer NOT NULL CHECK (version_no >= 1),
  awarded_on date NOT NULL,
  awarded_at timestamptz NOT NULL,
  supersedes_id uuid,
  recorded_by uuid NOT NULL,
  intent_id text NOT NULL CHECK (btrim(intent_id) <> '' AND char_length(intent_id) <= 128),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT tertiary_awards_scope_key UNIQUE (tenant_id, organization_id, id),
  CONSTRAINT tertiary_awards_org_fk FOREIGN KEY (organization_id, tenant_id)
    REFERENCES public.organizations (id, tenant_id) ON DELETE RESTRICT,
  CONSTRAINT tertiary_awards_classification_id_fk FOREIGN KEY (tenant_id, organization_id, classification_id)
    REFERENCES public.tertiary_award_classifications (tenant_id, organization_id, id) ON DELETE RESTRICT,
  CONSTRAINT tertiary_awards_intent_key UNIQUE (tenant_id, intent_id),
  CONSTRAINT tertiary_awards_version_key UNIQUE (tenant_id, organization_id, learner_ref, award_ref, version_no)
);

ALTER TABLE public.tertiary_awards ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS tertiary_awards_deny_direct ON public.tertiary_awards;
CREATE POLICY tertiary_awards_deny_direct ON public.tertiary_awards
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

DROP TRIGGER IF EXISTS tertiary_awards_append_only ON public.tertiary_awards;
CREATE TRIGGER tertiary_awards_append_only
  BEFORE UPDATE OR DELETE ON public.tertiary_awards
  FOR EACH ROW EXECUTE FUNCTION public.bp_tertiary_append_only_guard();

DROP TRIGGER IF EXISTS tertiary_awards_no_truncate ON public.tertiary_awards;
CREATE TRIGGER tertiary_awards_no_truncate
  BEFORE TRUNCATE ON public.tertiary_awards
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_tertiary_append_only_guard();

CREATE TABLE IF NOT EXISTS public.tertiary_ceremonies (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL,
  ceremony_key text NOT NULL CHECK (btrim(ceremony_key) <> '' AND char_length(ceremony_key) <= 128),
  version_no integer NOT NULL CHECK (version_no >= 1),
  title text NOT NULL CHECK (btrim(title) <> '' AND char_length(title) <= 200),
  audience text NOT NULL,
  capacity integer NOT NULL CHECK (capacity >= 1),
  interval_start timestamptz NOT NULL,
  interval_end timestamptz NOT NULL,
  status text NOT NULL CHECK (status IN ('published','superseded')),
  published_by uuid NOT NULL,
  intent_id text NOT NULL CHECK (btrim(intent_id) <> '' AND char_length(intent_id) <= 128),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT tertiary_ceremonies_scope_key UNIQUE (tenant_id, organization_id, id),
  CONSTRAINT tertiary_ceremonies_org_fk FOREIGN KEY (organization_id, tenant_id)
    REFERENCES public.organizations (id, tenant_id) ON DELETE RESTRICT,
  CONSTRAINT tertiary_ceremonies_intent_key UNIQUE (tenant_id, intent_id),
  CONSTRAINT tertiary_ceremonies_version_key UNIQUE (tenant_id, organization_id, ceremony_key, version_no),
  CONSTRAINT tertiary_ceremonies_interval CHECK (interval_end > interval_start)
);

ALTER TABLE public.tertiary_ceremonies ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS tertiary_ceremonies_deny_direct ON public.tertiary_ceremonies;
CREATE POLICY tertiary_ceremonies_deny_direct ON public.tertiary_ceremonies
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

CREATE TABLE IF NOT EXISTS public.tertiary_ceremony_registrations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL,
  ceremony_id uuid NOT NULL,
  award_id uuid NOT NULL,
  state text NOT NULL CHECK (state IN ('RESERVED','CANCELLED')),
  registered_by uuid NOT NULL,
  intent_id text NOT NULL CHECK (btrim(intent_id) <> '' AND char_length(intent_id) <= 128),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT tertiary_ceremony_registrations_scope_key UNIQUE (tenant_id, organization_id, id),
  CONSTRAINT tertiary_ceremony_registrations_org_fk FOREIGN KEY (organization_id, tenant_id)
    REFERENCES public.organizations (id, tenant_id) ON DELETE RESTRICT,
  CONSTRAINT tertiary_ceremony_registrations_ceremony_id_fk FOREIGN KEY (tenant_id, organization_id, ceremony_id)
    REFERENCES public.tertiary_ceremonies (tenant_id, organization_id, id) ON DELETE RESTRICT,
  CONSTRAINT tertiary_ceremony_registrations_award_id_fk FOREIGN KEY (tenant_id, organization_id, award_id)
    REFERENCES public.tertiary_awards (tenant_id, organization_id, id) ON DELETE RESTRICT,
  CONSTRAINT tertiary_ceremony_registrations_intent_key UNIQUE (tenant_id, intent_id)
);

CREATE UNIQUE INDEX IF NOT EXISTS tertiary_ceremony_registrations_one_reservation
  ON public.tertiary_ceremony_registrations (tenant_id, organization_id, ceremony_id, award_id) WHERE state = 'RESERVED';

ALTER TABLE public.tertiary_ceremony_registrations ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS tertiary_ceremony_registrations_deny_direct ON public.tertiary_ceremony_registrations;
CREATE POLICY tertiary_ceremony_registrations_deny_direct ON public.tertiary_ceremony_registrations
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

CREATE TABLE IF NOT EXISTS public.tertiary_ceremony_registration_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL,
  registration_id uuid NOT NULL,
  event text NOT NULL CHECK (event IN ('REGISTERED','CANCELLED')),
  actor_id uuid NOT NULL,
  intent_id text NOT NULL CHECK (btrim(intent_id) <> '' AND char_length(intent_id) <= 128),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT tertiary_ceremony_registration_events_scope_key UNIQUE (tenant_id, organization_id, id),
  CONSTRAINT tertiary_ceremony_registration_events_org_fk FOREIGN KEY (organization_id, tenant_id)
    REFERENCES public.organizations (id, tenant_id) ON DELETE RESTRICT,
  CONSTRAINT tertiary_ceremony_registration_events_registration_id_fk FOREIGN KEY (tenant_id, organization_id, registration_id)
    REFERENCES public.tertiary_ceremony_registrations (tenant_id, organization_id, id) ON DELETE RESTRICT,
  CONSTRAINT tertiary_ceremony_registration_events_intent_key UNIQUE (tenant_id, intent_id)
);

ALTER TABLE public.tertiary_ceremony_registration_events ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS tertiary_ceremony_registration_events_deny_direct ON public.tertiary_ceremony_registration_events;
CREATE POLICY tertiary_ceremony_registration_events_deny_direct ON public.tertiary_ceremony_registration_events
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

DROP TRIGGER IF EXISTS tertiary_ceremony_registration_events_append_only ON public.tertiary_ceremony_registration_events;
CREATE TRIGGER tertiary_ceremony_registration_events_append_only
  BEFORE UPDATE OR DELETE ON public.tertiary_ceremony_registration_events
  FOR EACH ROW EXECUTE FUNCTION public.bp_tertiary_append_only_guard();

DROP TRIGGER IF EXISTS tertiary_ceremony_registration_events_no_truncate ON public.tertiary_ceremony_registration_events;
CREATE TRIGGER tertiary_ceremony_registration_events_no_truncate
  BEFORE TRUNCATE ON public.tertiary_ceremony_registration_events
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_tertiary_append_only_guard();

CREATE TABLE IF NOT EXISTS public.tertiary_ceremony_attendance (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL,
  registration_id uuid NOT NULL,
  ceremony_id uuid NOT NULL,
  award_id uuid NOT NULL,
  version_no integer NOT NULL CHECK (version_no >= 1),
  status text NOT NULL CHECK (status IN ('PRESENT','NOT_PRESENT')),
  checkin_evidence_ref text NOT NULL CHECK (btrim(checkin_evidence_ref) <> '' AND char_length(checkin_evidence_ref) <= 256),
  correction_reason text CHECK (correction_reason IS NULL OR char_length(correction_reason) <= 1000),
  supersedes_id uuid,
  operator_id uuid NOT NULL,
  intent_id text NOT NULL CHECK (btrim(intent_id) <> '' AND char_length(intent_id) <= 128),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT tertiary_ceremony_attendance_scope_key UNIQUE (tenant_id, organization_id, id),
  CONSTRAINT tertiary_ceremony_attendance_org_fk FOREIGN KEY (organization_id, tenant_id)
    REFERENCES public.organizations (id, tenant_id) ON DELETE RESTRICT,
  CONSTRAINT tertiary_ceremony_attendance_registration_id_fk FOREIGN KEY (tenant_id, organization_id, registration_id)
    REFERENCES public.tertiary_ceremony_registrations (tenant_id, organization_id, id) ON DELETE RESTRICT,
  CONSTRAINT tertiary_ceremony_attendance_ceremony_id_fk FOREIGN KEY (tenant_id, organization_id, ceremony_id)
    REFERENCES public.tertiary_ceremonies (tenant_id, organization_id, id) ON DELETE RESTRICT,
  CONSTRAINT tertiary_ceremony_attendance_award_id_fk FOREIGN KEY (tenant_id, organization_id, award_id)
    REFERENCES public.tertiary_awards (tenant_id, organization_id, id) ON DELETE RESTRICT,
  CONSTRAINT tertiary_ceremony_attendance_intent_key UNIQUE (tenant_id, intent_id),
  CONSTRAINT tertiary_ceremony_attendance_version_key UNIQUE (tenant_id, organization_id, registration_id, version_no)
);

ALTER TABLE public.tertiary_ceremony_attendance ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS tertiary_ceremony_attendance_deny_direct ON public.tertiary_ceremony_attendance;
CREATE POLICY tertiary_ceremony_attendance_deny_direct ON public.tertiary_ceremony_attendance
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

DROP TRIGGER IF EXISTS tertiary_ceremony_attendance_append_only ON public.tertiary_ceremony_attendance;
CREATE TRIGGER tertiary_ceremony_attendance_append_only
  BEFORE UPDATE OR DELETE ON public.tertiary_ceremony_attendance
  FOR EACH ROW EXECUTE FUNCTION public.bp_tertiary_append_only_guard();

DROP TRIGGER IF EXISTS tertiary_ceremony_attendance_no_truncate ON public.tertiary_ceremony_attendance;
CREATE TRIGGER tertiary_ceremony_attendance_no_truncate
  BEFORE TRUNCATE ON public.tertiary_ceremony_attendance
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_tertiary_append_only_guard();

CREATE TABLE IF NOT EXISTS public.tertiary_certificates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL,
  award_id uuid NOT NULL,
  award_version_no integer NOT NULL,
  content_json text NOT NULL,
  content_sha256 text NOT NULL CHECK (content_sha256 ~ '^[0-9a-f]{64}$'),
  signature text NOT NULL,
  issuer_ref text NOT NULL,
  supersedes_id uuid,
  issued_by uuid NOT NULL,
  issued_at timestamptz NOT NULL,
  intent_id text NOT NULL CHECK (btrim(intent_id) <> '' AND char_length(intent_id) <= 128),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT tertiary_certificates_scope_key UNIQUE (tenant_id, organization_id, id),
  CONSTRAINT tertiary_certificates_org_fk FOREIGN KEY (organization_id, tenant_id)
    REFERENCES public.organizations (id, tenant_id) ON DELETE RESTRICT,
  CONSTRAINT tertiary_certificates_award_id_fk FOREIGN KEY (tenant_id, organization_id, award_id)
    REFERENCES public.tertiary_awards (tenant_id, organization_id, id) ON DELETE RESTRICT,
  CONSTRAINT tertiary_certificates_intent_key UNIQUE (tenant_id, intent_id),
  CONSTRAINT tertiary_certificates_content_key UNIQUE (tenant_id, organization_id, content_sha256)
);

ALTER TABLE public.tertiary_certificates ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS tertiary_certificates_deny_direct ON public.tertiary_certificates;
CREATE POLICY tertiary_certificates_deny_direct ON public.tertiary_certificates
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

DROP TRIGGER IF EXISTS tertiary_certificates_append_only ON public.tertiary_certificates;
CREATE TRIGGER tertiary_certificates_append_only
  BEFORE UPDATE OR DELETE ON public.tertiary_certificates
  FOR EACH ROW EXECUTE FUNCTION public.bp_tertiary_append_only_guard();

DROP TRIGGER IF EXISTS tertiary_certificates_no_truncate ON public.tertiary_certificates;
CREATE TRIGGER tertiary_certificates_no_truncate
  BEFORE TRUNCATE ON public.tertiary_certificates
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_tertiary_append_only_guard();

CREATE TABLE IF NOT EXISTS public.tertiary_certificate_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL,
  certificate_id uuid NOT NULL,
  event text NOT NULL CHECK (event IN ('ISSUED','SUPERSEDED','REVOKED')),
  reason text,
  actor_id uuid NOT NULL,
  intent_id text NOT NULL CHECK (btrim(intent_id) <> '' AND char_length(intent_id) <= 128),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT tertiary_certificate_events_scope_key UNIQUE (tenant_id, organization_id, id),
  CONSTRAINT tertiary_certificate_events_org_fk FOREIGN KEY (organization_id, tenant_id)
    REFERENCES public.organizations (id, tenant_id) ON DELETE RESTRICT,
  CONSTRAINT tertiary_certificate_events_certificate_id_fk FOREIGN KEY (tenant_id, organization_id, certificate_id)
    REFERENCES public.tertiary_certificates (tenant_id, organization_id, id) ON DELETE RESTRICT,
  CONSTRAINT tertiary_certificate_events_intent_key UNIQUE (tenant_id, intent_id)
);

ALTER TABLE public.tertiary_certificate_events ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS tertiary_certificate_events_deny_direct ON public.tertiary_certificate_events;
CREATE POLICY tertiary_certificate_events_deny_direct ON public.tertiary_certificate_events
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

DROP TRIGGER IF EXISTS tertiary_certificate_events_append_only ON public.tertiary_certificate_events;
CREATE TRIGGER tertiary_certificate_events_append_only
  BEFORE UPDATE OR DELETE ON public.tertiary_certificate_events
  FOR EACH ROW EXECUTE FUNCTION public.bp_tertiary_append_only_guard();

DROP TRIGGER IF EXISTS tertiary_certificate_events_no_truncate ON public.tertiary_certificate_events;
CREATE TRIGGER tertiary_certificate_events_no_truncate
  BEFORE TRUNCATE ON public.tertiary_certificate_events
  FOR EACH STATEMENT EXECUTE FUNCTION public.bp_tertiary_append_only_guard();

CREATE TABLE IF NOT EXISTS public.tertiary_alumni_invitations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  organization_id uuid NOT NULL,
  award_id uuid NOT NULL,
  purpose text NOT NULL CHECK (btrim(purpose) <> '' AND char_length(purpose) <= 64),
  recipient_ref text NOT NULL CHECK (btrim(recipient_ref) <> '' AND char_length(recipient_ref) <= 128),
  channel text NOT NULL CHECK (btrim(channel) <> '' AND char_length(channel) <= 32),
  policy_version_id uuid NOT NULL,
  state text NOT NULL CHECK (state IN ('QUEUED','WITHDRAWN','DISPATCHED','DECLINED','EXPIRED')),
  expires_at timestamptz NOT NULL,
  state_changed_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid NOT NULL,
  intent_id text NOT NULL CHECK (btrim(intent_id) <> '' AND char_length(intent_id) <= 128),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT tertiary_alumni_invitations_scope_key UNIQUE (tenant_id, organization_id, id),
  CONSTRAINT tertiary_alumni_invitations_org_fk FOREIGN KEY (organization_id, tenant_id)
    REFERENCES public.organizations (id, tenant_id) ON DELETE RESTRICT,
  CONSTRAINT tertiary_alumni_invitations_award_id_fk FOREIGN KEY (tenant_id, organization_id, award_id)
    REFERENCES public.tertiary_awards (tenant_id, organization_id, id) ON DELETE RESTRICT,
  CONSTRAINT tertiary_alumni_invitations_policy_version_id_fk FOREIGN KEY (tenant_id, organization_id, policy_version_id)
    REFERENCES public.tertiary_policy_versions (tenant_id, organization_id, id) ON DELETE RESTRICT,
  CONSTRAINT tertiary_alumni_invitations_intent_key UNIQUE (tenant_id, intent_id)
);

ALTER TABLE public.tertiary_alumni_invitations ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS tertiary_alumni_invitations_deny_direct ON public.tertiary_alumni_invitations;
CREATE POLICY tertiary_alumni_invitations_deny_direct ON public.tertiary_alumni_invitations
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

COMMIT;
