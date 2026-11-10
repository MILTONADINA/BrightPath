-- INV-TENANCY-010: the tertiary examination tables added in this branch have
-- RLS enabled and no policy (deny-all to anon/authenticated by default). The
-- backend reaches them through service_role, which bypasses RLS. This states
-- the deny explicitly and is behaviour-neutral: it grants nothing and changes
-- no existing access. Same pattern as 20260906040000_baseline_tables_explicit_deny_policies.sql.
BEGIN;

ALTER TABLE public.university_exam_accommodation_decisions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS university_exam_accommodation_decisions_deny_direct ON public.university_exam_accommodation_decisions;
CREATE POLICY university_exam_accommodation_decisions_deny_direct ON public.university_exam_accommodation_decisions
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

ALTER TABLE public.university_exam_arrangement_requests ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS university_exam_arrangement_requests_deny_direct ON public.university_exam_arrangement_requests;
CREATE POLICY university_exam_arrangement_requests_deny_direct ON public.university_exam_arrangement_requests
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

ALTER TABLE public.university_exam_attempts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS university_exam_attempts_deny_direct ON public.university_exam_attempts;
CREATE POLICY university_exam_attempts_deny_direct ON public.university_exam_attempts
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

ALTER TABLE public.university_exam_components ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS university_exam_components_deny_direct ON public.university_exam_components;
CREATE POLICY university_exam_components_deny_direct ON public.university_exam_components
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

ALTER TABLE public.university_exam_custody_gaps ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS university_exam_custody_gaps_deny_direct ON public.university_exam_custody_gaps;
CREATE POLICY university_exam_custody_gaps_deny_direct ON public.university_exam_custody_gaps
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

ALTER TABLE public.university_exam_eligibility_policy_versions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS university_exam_eligibility_policy_versions_deny_direct ON public.university_exam_eligibility_policy_versions;
CREATE POLICY university_exam_eligibility_policy_versions_deny_direct ON public.university_exam_eligibility_policy_versions
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

ALTER TABLE public.university_exam_integrity_evidence ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS university_exam_integrity_evidence_deny_direct ON public.university_exam_integrity_evidence;
CREATE POLICY university_exam_integrity_evidence_deny_direct ON public.university_exam_integrity_evidence
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

ALTER TABLE public.university_exam_integrity_incidents ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS university_exam_integrity_incidents_deny_direct ON public.university_exam_integrity_incidents;
CREATE POLICY university_exam_integrity_incidents_deny_direct ON public.university_exam_integrity_incidents
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

ALTER TABLE public.university_exam_invigilator_acknowledgments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS university_exam_invigilator_acknowledgments_deny_direct ON public.university_exam_invigilator_acknowledgments;
CREATE POLICY university_exam_invigilator_acknowledgments_deny_direct ON public.university_exam_invigilator_acknowledgments
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

ALTER TABLE public.university_exam_invigilator_policies ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS university_exam_invigilator_policies_deny_direct ON public.university_exam_invigilator_policies;
CREATE POLICY university_exam_invigilator_policies_deny_direct ON public.university_exam_invigilator_policies
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

ALTER TABLE public.university_exam_invigilator_transitions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS university_exam_invigilator_transitions_deny_direct ON public.university_exam_invigilator_transitions;
CREATE POLICY university_exam_invigilator_transitions_deny_direct ON public.university_exam_invigilator_transitions
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

ALTER TABLE public.university_exam_mode_activations ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS university_exam_mode_activations_deny_direct ON public.university_exam_mode_activations;
CREATE POLICY university_exam_mode_activations_deny_direct ON public.university_exam_mode_activations
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

ALTER TABLE public.university_exam_registration_decisions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS university_exam_registration_decisions_deny_direct ON public.university_exam_registration_decisions;
CREATE POLICY university_exam_registration_decisions_deny_direct ON public.university_exam_registration_decisions
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

ALTER TABLE public.university_exam_report_policies ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS university_exam_report_policies_deny_direct ON public.university_exam_report_policies;
CREATE POLICY university_exam_report_policies_deny_direct ON public.university_exam_report_policies
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

ALTER TABLE public.university_exam_restrictions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS university_exam_restrictions_deny_direct ON public.university_exam_restrictions;
CREATE POLICY university_exam_restrictions_deny_direct ON public.university_exam_restrictions
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

ALTER TABLE public.university_exam_seat_reservations ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS university_exam_seat_reservations_deny_direct ON public.university_exam_seat_reservations;
CREATE POLICY university_exam_seat_reservations_deny_direct ON public.university_exam_seat_reservations
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

ALTER TABLE public.university_exam_slips ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS university_exam_slips_deny_direct ON public.university_exam_slips;
CREATE POLICY university_exam_slips_deny_direct ON public.university_exam_slips
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

ALTER TABLE public.university_exam_venue_evidence ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS university_exam_venue_evidence_deny_direct ON public.university_exam_venue_evidence;
CREATE POLICY university_exam_venue_evidence_deny_direct ON public.university_exam_venue_evidence
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

ALTER TABLE public.university_exam_view_cache_policies ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS university_exam_view_cache_policies_deny_direct ON public.university_exam_view_cache_policies;
CREATE POLICY university_exam_view_cache_policies_deny_direct ON public.university_exam_view_cache_policies
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

COMMIT;
