-- INV-AUTHZ-028 / INV-TENANCY-010 (op-replay, 2026-11-18): close 139 browser-applicable
-- tenant policies on 62 tables. Each was created TO public (so it applied to anon
-- and authenticated) with a tenant-match predicate, a latent direct-read/write
-- path while no profile is approved. The set is exactly the replayed
-- pg_policies rows with 'public' in roles and a non-false USING on a fresh
-- whole-chain replay (scripts/lib/pglite-whole-chain-replay.mjs):
--   recruitment_*, admission_*, placement_*, activity_*, plus the same class on
--   alumni_contribution*, in_kind_* and valuation_policy_versions.
-- Each is dropped by name and replaced with the deny-direct pattern of
-- 20261118160000 / 20261118190100: RLS on, one constant-false policy for the
-- client roles, and no PUBLIC/anon/authenticated table privilege. The NestJS
-- service_role path (BYPASSRLS, tenant-predicated) is the only reader/writer;
-- no portal, Flutter or Edge Function source names these tables.
--
-- Restore path: forward-only policy/privilege change; no data is changed.
BEGIN;

-- activity_event_versions
ALTER TABLE public.activity_event_versions ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "activity_event_versions_insert_tenant" ON public.activity_event_versions;
DROP POLICY IF EXISTS "activity_event_versions_select_tenant" ON public.activity_event_versions;
DROP POLICY IF EXISTS activity_event_versions_deny_direct ON public.activity_event_versions;
CREATE POLICY activity_event_versions_deny_direct ON public.activity_event_versions
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
REVOKE ALL ON TABLE public.activity_event_versions FROM PUBLIC, anon, authenticated;

-- activity_events
ALTER TABLE public.activity_events ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "activity_events_insert_tenant" ON public.activity_events;
DROP POLICY IF EXISTS "activity_events_select_tenant" ON public.activity_events;
DROP POLICY IF EXISTS "activity_events_update_tenant" ON public.activity_events;
DROP POLICY IF EXISTS activity_events_deny_direct ON public.activity_events;
CREATE POLICY activity_events_deny_direct ON public.activity_events
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
REVOKE ALL ON TABLE public.activity_events FROM PUBLIC, anon, authenticated;

-- activity_media_publications
ALTER TABLE public.activity_media_publications ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "activity_media_publications_insert_tenant" ON public.activity_media_publications;
DROP POLICY IF EXISTS "activity_media_publications_select_tenant" ON public.activity_media_publications;
DROP POLICY IF EXISTS "activity_media_publications_update_tenant" ON public.activity_media_publications;
DROP POLICY IF EXISTS activity_media_publications_deny_direct ON public.activity_media_publications;
CREATE POLICY activity_media_publications_deny_direct ON public.activity_media_publications
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
REVOKE ALL ON TABLE public.activity_media_publications FROM PUBLIC, anon, authenticated;

-- activity_participation_records
ALTER TABLE public.activity_participation_records ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "activity_participation_records_insert_tenant" ON public.activity_participation_records;
DROP POLICY IF EXISTS "activity_participation_records_select_tenant" ON public.activity_participation_records;
DROP POLICY IF EXISTS "activity_participation_records_update_tenant" ON public.activity_participation_records;
DROP POLICY IF EXISTS activity_participation_records_deny_direct ON public.activity_participation_records;
CREATE POLICY activity_participation_records_deny_direct ON public.activity_participation_records
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
REVOKE ALL ON TABLE public.activity_participation_records FROM PUBLIC, anon, authenticated;

-- activity_recognitions
ALTER TABLE public.activity_recognitions ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "activity_recognitions_insert_tenant" ON public.activity_recognitions;
DROP POLICY IF EXISTS "activity_recognitions_select_tenant" ON public.activity_recognitions;
DROP POLICY IF EXISTS "activity_recognitions_update_tenant" ON public.activity_recognitions;
DROP POLICY IF EXISTS activity_recognitions_deny_direct ON public.activity_recognitions;
CREATE POLICY activity_recognitions_deny_direct ON public.activity_recognitions
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
REVOKE ALL ON TABLE public.activity_recognitions FROM PUBLIC, anon, authenticated;

-- activity_result_versions
ALTER TABLE public.activity_result_versions ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "activity_result_versions_insert_tenant" ON public.activity_result_versions;
DROP POLICY IF EXISTS "activity_result_versions_select_tenant" ON public.activity_result_versions;
DROP POLICY IF EXISTS activity_result_versions_deny_direct ON public.activity_result_versions;
CREATE POLICY activity_result_versions_deny_direct ON public.activity_result_versions
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
REVOKE ALL ON TABLE public.activity_result_versions FROM PUBLIC, anon, authenticated;

-- activity_results
ALTER TABLE public.activity_results ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "activity_results_insert_tenant" ON public.activity_results;
DROP POLICY IF EXISTS "activity_results_select_tenant" ON public.activity_results;
DROP POLICY IF EXISTS activity_results_deny_direct ON public.activity_results;
CREATE POLICY activity_results_deny_direct ON public.activity_results
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
REVOKE ALL ON TABLE public.activity_results FROM PUBLIC, anon, authenticated;

-- admission_appeals
ALTER TABLE public.admission_appeals ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "admission_appeals_insert_tenant" ON public.admission_appeals;
DROP POLICY IF EXISTS "admission_appeals_select_tenant" ON public.admission_appeals;
DROP POLICY IF EXISTS "admission_appeals_update_tenant" ON public.admission_appeals;
DROP POLICY IF EXISTS admission_appeals_deny_direct ON public.admission_appeals;
CREATE POLICY admission_appeals_deny_direct ON public.admission_appeals
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
REVOKE ALL ON TABLE public.admission_appeals FROM PUBLIC, anon, authenticated;

-- admission_applications
ALTER TABLE public.admission_applications ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "admission_applications_insert_tenant" ON public.admission_applications;
DROP POLICY IF EXISTS "admission_applications_select_tenant" ON public.admission_applications;
DROP POLICY IF EXISTS "admission_applications_update_tenant" ON public.admission_applications;
DROP POLICY IF EXISTS admission_applications_deny_direct ON public.admission_applications;
CREATE POLICY admission_applications_deny_direct ON public.admission_applications
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
REVOKE ALL ON TABLE public.admission_applications FROM PUBLIC, anon, authenticated;

-- admission_capacity_reservations
ALTER TABLE public.admission_capacity_reservations ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "admission_capacity_reservations_insert_tenant" ON public.admission_capacity_reservations;
DROP POLICY IF EXISTS "admission_capacity_reservations_select_tenant" ON public.admission_capacity_reservations;
DROP POLICY IF EXISTS admission_capacity_reservations_deny_direct ON public.admission_capacity_reservations;
CREATE POLICY admission_capacity_reservations_deny_direct ON public.admission_capacity_reservations
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
REVOKE ALL ON TABLE public.admission_capacity_reservations FROM PUBLIC, anon, authenticated;

-- admission_capacity_versions
ALTER TABLE public.admission_capacity_versions ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "admission_capacity_versions_insert_tenant" ON public.admission_capacity_versions;
DROP POLICY IF EXISTS "admission_capacity_versions_select_tenant" ON public.admission_capacity_versions;
DROP POLICY IF EXISTS admission_capacity_versions_deny_direct ON public.admission_capacity_versions;
CREATE POLICY admission_capacity_versions_deny_direct ON public.admission_capacity_versions
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
REVOKE ALL ON TABLE public.admission_capacity_versions FROM PUBLIC, anon, authenticated;

-- admission_corrections
ALTER TABLE public.admission_corrections ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "admission_corrections_insert_tenant" ON public.admission_corrections;
DROP POLICY IF EXISTS "admission_corrections_select_tenant" ON public.admission_corrections;
DROP POLICY IF EXISTS admission_corrections_deny_direct ON public.admission_corrections;
CREATE POLICY admission_corrections_deny_direct ON public.admission_corrections
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
REVOKE ALL ON TABLE public.admission_corrections FROM PUBLIC, anon, authenticated;

-- admission_decisions
ALTER TABLE public.admission_decisions ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "admission_decisions_insert_tenant" ON public.admission_decisions;
DROP POLICY IF EXISTS "admission_decisions_select_tenant" ON public.admission_decisions;
DROP POLICY IF EXISTS admission_decisions_deny_direct ON public.admission_decisions;
CREATE POLICY admission_decisions_deny_direct ON public.admission_decisions
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
REVOKE ALL ON TABLE public.admission_decisions FROM PUBLIC, anon, authenticated;

-- admission_evidence_requests
ALTER TABLE public.admission_evidence_requests ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "admission_evidence_requests_insert_tenant" ON public.admission_evidence_requests;
DROP POLICY IF EXISTS "admission_evidence_requests_select_tenant" ON public.admission_evidence_requests;
DROP POLICY IF EXISTS admission_evidence_requests_deny_direct ON public.admission_evidence_requests;
CREATE POLICY admission_evidence_requests_deny_direct ON public.admission_evidence_requests
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
REVOKE ALL ON TABLE public.admission_evidence_requests FROM PUBLIC, anon, authenticated;

-- admission_expiry_policy_versions
ALTER TABLE public.admission_expiry_policy_versions ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "admission_expiry_policy_versions_insert_tenant" ON public.admission_expiry_policy_versions;
DROP POLICY IF EXISTS "admission_expiry_policy_versions_select_tenant" ON public.admission_expiry_policy_versions;
DROP POLICY IF EXISTS admission_expiry_policy_versions_deny_direct ON public.admission_expiry_policy_versions;
CREATE POLICY admission_expiry_policy_versions_deny_direct ON public.admission_expiry_policy_versions
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
REVOKE ALL ON TABLE public.admission_expiry_policy_versions FROM PUBLIC, anon, authenticated;

-- admission_lead_conversions
ALTER TABLE public.admission_lead_conversions ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "admission_lead_conversions_insert_tenant" ON public.admission_lead_conversions;
DROP POLICY IF EXISTS "admission_lead_conversions_select_tenant" ON public.admission_lead_conversions;
DROP POLICY IF EXISTS admission_lead_conversions_deny_direct ON public.admission_lead_conversions;
CREATE POLICY admission_lead_conversions_deny_direct ON public.admission_lead_conversions
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
REVOKE ALL ON TABLE public.admission_lead_conversions FROM PUBLIC, anon, authenticated;

-- admission_lead_followups
ALTER TABLE public.admission_lead_followups ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "admission_lead_followups_insert_tenant" ON public.admission_lead_followups;
DROP POLICY IF EXISTS "admission_lead_followups_select_tenant" ON public.admission_lead_followups;
DROP POLICY IF EXISTS admission_lead_followups_deny_direct ON public.admission_lead_followups;
CREATE POLICY admission_lead_followups_deny_direct ON public.admission_lead_followups
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
REVOKE ALL ON TABLE public.admission_lead_followups FROM PUBLIC, anon, authenticated;

-- admission_lead_policies
ALTER TABLE public.admission_lead_policies ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "admission_lead_policies_insert_tenant" ON public.admission_lead_policies;
DROP POLICY IF EXISTS "admission_lead_policies_select_tenant" ON public.admission_lead_policies;
DROP POLICY IF EXISTS admission_lead_policies_deny_direct ON public.admission_lead_policies;
CREATE POLICY admission_lead_policies_deny_direct ON public.admission_lead_policies
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
REVOKE ALL ON TABLE public.admission_lead_policies FROM PUBLIC, anon, authenticated;

-- admission_leads
ALTER TABLE public.admission_leads ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "admission_leads_insert_tenant" ON public.admission_leads;
DROP POLICY IF EXISTS "admission_leads_select_tenant" ON public.admission_leads;
DROP POLICY IF EXISTS "admission_leads_update_tenant" ON public.admission_leads;
DROP POLICY IF EXISTS admission_leads_deny_direct ON public.admission_leads;
CREATE POLICY admission_leads_deny_direct ON public.admission_leads
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
REVOKE ALL ON TABLE public.admission_leads FROM PUBLIC, anon, authenticated;

-- admission_offers
ALTER TABLE public.admission_offers ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "admission_offers_insert_tenant" ON public.admission_offers;
DROP POLICY IF EXISTS "admission_offers_select_tenant" ON public.admission_offers;
DROP POLICY IF EXISTS admission_offers_deny_direct ON public.admission_offers;
CREATE POLICY admission_offers_deny_direct ON public.admission_offers
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
REVOKE ALL ON TABLE public.admission_offers FROM PUBLIC, anon, authenticated;

-- admission_outbox
ALTER TABLE public.admission_outbox ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "admission_outbox_insert_tenant" ON public.admission_outbox;
DROP POLICY IF EXISTS "admission_outbox_select_tenant" ON public.admission_outbox;
DROP POLICY IF EXISTS admission_outbox_deny_direct ON public.admission_outbox;
CREATE POLICY admission_outbox_deny_direct ON public.admission_outbox
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
REVOKE ALL ON TABLE public.admission_outbox FROM PUBLIC, anon, authenticated;

-- admission_policy_versions
ALTER TABLE public.admission_policy_versions ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "admission_policy_versions_insert_tenant" ON public.admission_policy_versions;
DROP POLICY IF EXISTS "admission_policy_versions_select_tenant" ON public.admission_policy_versions;
DROP POLICY IF EXISTS admission_policy_versions_deny_direct ON public.admission_policy_versions;
CREATE POLICY admission_policy_versions_deny_direct ON public.admission_policy_versions
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
REVOKE ALL ON TABLE public.admission_policy_versions FROM PUBLIC, anon, authenticated;

-- admission_reviews
ALTER TABLE public.admission_reviews ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "admission_reviews_insert_tenant" ON public.admission_reviews;
DROP POLICY IF EXISTS "admission_reviews_select_tenant" ON public.admission_reviews;
DROP POLICY IF EXISTS admission_reviews_deny_direct ON public.admission_reviews;
CREATE POLICY admission_reviews_deny_direct ON public.admission_reviews
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
REVOKE ALL ON TABLE public.admission_reviews FROM PUBLIC, anon, authenticated;

-- alumni_contribution_families
ALTER TABLE public.alumni_contribution_families ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "alumni_contribution_families_delete_tenant" ON public.alumni_contribution_families;
DROP POLICY IF EXISTS "alumni_contribution_families_insert_tenant" ON public.alumni_contribution_families;
DROP POLICY IF EXISTS "alumni_contribution_families_select_tenant" ON public.alumni_contribution_families;
DROP POLICY IF EXISTS "alumni_contribution_families_update_tenant" ON public.alumni_contribution_families;
DROP POLICY IF EXISTS alumni_contribution_families_deny_direct ON public.alumni_contribution_families;
CREATE POLICY alumni_contribution_families_deny_direct ON public.alumni_contribution_families
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
REVOKE ALL ON TABLE public.alumni_contribution_families FROM PUBLIC, anon, authenticated;

-- alumni_contribution_instants
ALTER TABLE public.alumni_contribution_instants ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "alumni_contribution_instants_delete_tenant" ON public.alumni_contribution_instants;
DROP POLICY IF EXISTS "alumni_contribution_instants_insert_tenant" ON public.alumni_contribution_instants;
DROP POLICY IF EXISTS "alumni_contribution_instants_select_tenant" ON public.alumni_contribution_instants;
DROP POLICY IF EXISTS alumni_contribution_instants_deny_direct ON public.alumni_contribution_instants;
CREATE POLICY alumni_contribution_instants_deny_direct ON public.alumni_contribution_instants
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
REVOKE ALL ON TABLE public.alumni_contribution_instants FROM PUBLIC, anon, authenticated;

-- alumni_contributions_legacy_quarantine
ALTER TABLE public.alumni_contributions_legacy_quarantine ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "alumni_contributions_legacy_quarantine_select_tenant" ON public.alumni_contributions_legacy_quarantine;
DROP POLICY IF EXISTS alumni_contributions_legacy_quarantine_deny_direct ON public.alumni_contributions_legacy_quarantine;
CREATE POLICY alumni_contributions_legacy_quarantine_deny_direct ON public.alumni_contributions_legacy_quarantine
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
REVOKE ALL ON TABLE public.alumni_contributions_legacy_quarantine FROM PUBLIC, anon, authenticated;

-- in_kind_acceptance_versions
ALTER TABLE public.in_kind_acceptance_versions ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "in_kind_acceptance_versions_delete_tenant" ON public.in_kind_acceptance_versions;
DROP POLICY IF EXISTS "in_kind_acceptance_versions_insert_tenant" ON public.in_kind_acceptance_versions;
DROP POLICY IF EXISTS "in_kind_acceptance_versions_select_tenant" ON public.in_kind_acceptance_versions;
DROP POLICY IF EXISTS in_kind_acceptance_versions_deny_direct ON public.in_kind_acceptance_versions;
CREATE POLICY in_kind_acceptance_versions_deny_direct ON public.in_kind_acceptance_versions
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
REVOKE ALL ON TABLE public.in_kind_acceptance_versions FROM PUBLIC, anon, authenticated;

-- in_kind_custody_completions
ALTER TABLE public.in_kind_custody_completions ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "in_kind_custody_completions_delete_tenant" ON public.in_kind_custody_completions;
DROP POLICY IF EXISTS "in_kind_custody_completions_insert_tenant" ON public.in_kind_custody_completions;
DROP POLICY IF EXISTS "in_kind_custody_completions_select_tenant" ON public.in_kind_custody_completions;
DROP POLICY IF EXISTS in_kind_custody_completions_deny_direct ON public.in_kind_custody_completions;
CREATE POLICY in_kind_custody_completions_deny_direct ON public.in_kind_custody_completions
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
REVOKE ALL ON TABLE public.in_kind_custody_completions FROM PUBLIC, anon, authenticated;

-- placement_approvals
ALTER TABLE public.placement_approvals ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "placement_approvals_insert_tenant" ON public.placement_approvals;
DROP POLICY IF EXISTS "placement_approvals_select_tenant" ON public.placement_approvals;
DROP POLICY IF EXISTS placement_approvals_deny_direct ON public.placement_approvals;
CREATE POLICY placement_approvals_deny_direct ON public.placement_approvals
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
REVOKE ALL ON TABLE public.placement_approvals FROM PUBLIC, anon, authenticated;

-- placement_assessment_components
ALTER TABLE public.placement_assessment_components ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "placement_assessment_components_insert_tenant" ON public.placement_assessment_components;
DROP POLICY IF EXISTS "placement_assessment_components_select_tenant" ON public.placement_assessment_components;
DROP POLICY IF EXISTS placement_assessment_components_deny_direct ON public.placement_assessment_components;
CREATE POLICY placement_assessment_components_deny_direct ON public.placement_assessment_components
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
REVOKE ALL ON TABLE public.placement_assessment_components FROM PUBLIC, anon, authenticated;

-- placement_assessment_schema_components
ALTER TABLE public.placement_assessment_schema_components ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "placement_assessment_schema_components_insert_tenant" ON public.placement_assessment_schema_components;
DROP POLICY IF EXISTS "placement_assessment_schema_components_select_tenant" ON public.placement_assessment_schema_components;
DROP POLICY IF EXISTS placement_assessment_schema_components_deny_direct ON public.placement_assessment_schema_components;
CREATE POLICY placement_assessment_schema_components_deny_direct ON public.placement_assessment_schema_components
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
REVOKE ALL ON TABLE public.placement_assessment_schema_components FROM PUBLIC, anon, authenticated;

-- placement_assessment_schemas
ALTER TABLE public.placement_assessment_schemas ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "placement_assessment_schemas_insert_tenant" ON public.placement_assessment_schemas;
DROP POLICY IF EXISTS "placement_assessment_schemas_select_tenant" ON public.placement_assessment_schemas;
DROP POLICY IF EXISTS placement_assessment_schemas_deny_direct ON public.placement_assessment_schemas;
CREATE POLICY placement_assessment_schemas_deny_direct ON public.placement_assessment_schemas
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
REVOKE ALL ON TABLE public.placement_assessment_schemas FROM PUBLIC, anon, authenticated;

-- placement_conflict_declarations
ALTER TABLE public.placement_conflict_declarations ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "placement_conflict_declarations_insert_tenant" ON public.placement_conflict_declarations;
DROP POLICY IF EXISTS "placement_conflict_declarations_select_tenant" ON public.placement_conflict_declarations;
DROP POLICY IF EXISTS placement_conflict_declarations_deny_direct ON public.placement_conflict_declarations;
CREATE POLICY placement_conflict_declarations_deny_direct ON public.placement_conflict_declarations
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
REVOKE ALL ON TABLE public.placement_conflict_declarations FROM PUBLIC, anon, authenticated;

-- placement_evidence_records
ALTER TABLE public.placement_evidence_records ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "placement_evidence_insert_tenant" ON public.placement_evidence_records;
DROP POLICY IF EXISTS "placement_evidence_select_tenant" ON public.placement_evidence_records;
DROP POLICY IF EXISTS placement_evidence_records_deny_direct ON public.placement_evidence_records;
CREATE POLICY placement_evidence_records_deny_direct ON public.placement_evidence_records
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
REVOKE ALL ON TABLE public.placement_evidence_records FROM PUBLIC, anon, authenticated;

-- placement_log_attestations
ALTER TABLE public.placement_log_attestations ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "placement_log_attestations_insert_tenant" ON public.placement_log_attestations;
DROP POLICY IF EXISTS "placement_log_attestations_select_tenant" ON public.placement_log_attestations;
DROP POLICY IF EXISTS placement_log_attestations_deny_direct ON public.placement_log_attestations;
CREATE POLICY placement_log_attestations_deny_direct ON public.placement_log_attestations
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
REVOKE ALL ON TABLE public.placement_log_attestations FROM PUBLIC, anon, authenticated;

-- placement_log_dispute_resolutions
ALTER TABLE public.placement_log_dispute_resolutions ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "placement_log_dispute_resolutions_insert_tenant" ON public.placement_log_dispute_resolutions;
DROP POLICY IF EXISTS "placement_log_dispute_resolutions_select_tenant" ON public.placement_log_dispute_resolutions;
DROP POLICY IF EXISTS placement_log_dispute_resolutions_deny_direct ON public.placement_log_dispute_resolutions;
CREATE POLICY placement_log_dispute_resolutions_deny_direct ON public.placement_log_dispute_resolutions
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
REVOKE ALL ON TABLE public.placement_log_dispute_resolutions FROM PUBLIC, anon, authenticated;

-- placement_log_disputes
ALTER TABLE public.placement_log_disputes ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "placement_log_disputes_insert_tenant" ON public.placement_log_disputes;
DROP POLICY IF EXISTS "placement_log_disputes_select_tenant" ON public.placement_log_disputes;
DROP POLICY IF EXISTS placement_log_disputes_deny_direct ON public.placement_log_disputes;
CREATE POLICY placement_log_disputes_deny_direct ON public.placement_log_disputes
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
REVOKE ALL ON TABLE public.placement_log_disputes FROM PUBLIC, anon, authenticated;

-- placement_log_evidence
ALTER TABLE public.placement_log_evidence ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "placement_log_evidence_insert_tenant" ON public.placement_log_evidence;
DROP POLICY IF EXISTS "placement_log_evidence_select_tenant" ON public.placement_log_evidence;
DROP POLICY IF EXISTS placement_log_evidence_deny_direct ON public.placement_log_evidence;
CREATE POLICY placement_log_evidence_deny_direct ON public.placement_log_evidence
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
REVOKE ALL ON TABLE public.placement_log_evidence FROM PUBLIC, anon, authenticated;

-- placement_outcomes
ALTER TABLE public.placement_outcomes ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "placement_outcomes_insert_tenant" ON public.placement_outcomes;
DROP POLICY IF EXISTS "placement_outcomes_select_tenant" ON public.placement_outcomes;
DROP POLICY IF EXISTS placement_outcomes_deny_direct ON public.placement_outcomes;
CREATE POLICY placement_outcomes_deny_direct ON public.placement_outcomes
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
REVOKE ALL ON TABLE public.placement_outcomes FROM PUBLIC, anon, authenticated;

-- placement_plan_obligations
ALTER TABLE public.placement_plan_obligations ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "placement_plan_obligations_insert_tenant" ON public.placement_plan_obligations;
DROP POLICY IF EXISTS "placement_plan_obligations_select_tenant" ON public.placement_plan_obligations;
DROP POLICY IF EXISTS placement_plan_obligations_deny_direct ON public.placement_plan_obligations;
CREATE POLICY placement_plan_obligations_deny_direct ON public.placement_plan_obligations
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
REVOKE ALL ON TABLE public.placement_plan_obligations FROM PUBLIC, anon, authenticated;

-- placement_requirements
ALTER TABLE public.placement_requirements ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "placement_requirements_insert_tenant" ON public.placement_requirements;
DROP POLICY IF EXISTS "placement_requirements_select_tenant" ON public.placement_requirements;
DROP POLICY IF EXISTS placement_requirements_deny_direct ON public.placement_requirements;
CREATE POLICY placement_requirements_deny_direct ON public.placement_requirements
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
REVOKE ALL ON TABLE public.placement_requirements FROM PUBLIC, anon, authenticated;

-- placement_starts
ALTER TABLE public.placement_starts ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "placement_starts_insert_tenant" ON public.placement_starts;
DROP POLICY IF EXISTS "placement_starts_select_tenant" ON public.placement_starts;
DROP POLICY IF EXISTS placement_starts_deny_direct ON public.placement_starts;
CREATE POLICY placement_starts_deny_direct ON public.placement_starts
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
REVOKE ALL ON TABLE public.placement_starts FROM PUBLIC, anon, authenticated;

-- placement_supervisor_assignments
ALTER TABLE public.placement_supervisor_assignments ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "placement_supervisor_assignments_insert_tenant" ON public.placement_supervisor_assignments;
DROP POLICY IF EXISTS "placement_supervisor_assignments_select_tenant" ON public.placement_supervisor_assignments;
DROP POLICY IF EXISTS placement_supervisor_assignments_deny_direct ON public.placement_supervisor_assignments;
CREATE POLICY placement_supervisor_assignments_deny_direct ON public.placement_supervisor_assignments
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
REVOKE ALL ON TABLE public.placement_supervisor_assignments FROM PUBLIC, anon, authenticated;

-- recruitment_accommodations
ALTER TABLE public.recruitment_accommodations ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "recruitment_accommodations_insert_tenant" ON public.recruitment_accommodations;
DROP POLICY IF EXISTS "recruitment_accommodations_select_tenant" ON public.recruitment_accommodations;
DROP POLICY IF EXISTS recruitment_accommodations_deny_direct ON public.recruitment_accommodations;
CREATE POLICY recruitment_accommodations_deny_direct ON public.recruitment_accommodations
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
REVOKE ALL ON TABLE public.recruitment_accommodations FROM PUBLIC, anon, authenticated;

-- recruitment_appeals
ALTER TABLE public.recruitment_appeals ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "recruitment_appeals_insert_tenant" ON public.recruitment_appeals;
DROP POLICY IF EXISTS "recruitment_appeals_select_tenant" ON public.recruitment_appeals;
DROP POLICY IF EXISTS recruitment_appeals_deny_direct ON public.recruitment_appeals;
CREATE POLICY recruitment_appeals_deny_direct ON public.recruitment_appeals
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
REVOKE ALL ON TABLE public.recruitment_appeals FROM PUBLIC, anon, authenticated;

-- recruitment_application_intents
ALTER TABLE public.recruitment_application_intents ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "recruitment_application_intents_insert_tenant" ON public.recruitment_application_intents;
DROP POLICY IF EXISTS "recruitment_application_intents_select_tenant" ON public.recruitment_application_intents;
DROP POLICY IF EXISTS recruitment_application_intents_deny_direct ON public.recruitment_application_intents;
CREATE POLICY recruitment_application_intents_deny_direct ON public.recruitment_application_intents
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
REVOKE ALL ON TABLE public.recruitment_application_intents FROM PUBLIC, anon, authenticated;

-- recruitment_application_versions
ALTER TABLE public.recruitment_application_versions ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "recruitment_application_versions_insert_tenant" ON public.recruitment_application_versions;
DROP POLICY IF EXISTS "recruitment_application_versions_select_tenant" ON public.recruitment_application_versions;
DROP POLICY IF EXISTS recruitment_application_versions_deny_direct ON public.recruitment_application_versions;
CREATE POLICY recruitment_application_versions_deny_direct ON public.recruitment_application_versions
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
REVOKE ALL ON TABLE public.recruitment_application_versions FROM PUBLIC, anon, authenticated;

-- recruitment_applications
ALTER TABLE public.recruitment_applications ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "recruitment_applications_insert_tenant" ON public.recruitment_applications;
DROP POLICY IF EXISTS "recruitment_applications_select_tenant" ON public.recruitment_applications;
DROP POLICY IF EXISTS recruitment_applications_deny_direct ON public.recruitment_applications;
CREATE POLICY recruitment_applications_deny_direct ON public.recruitment_applications
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
REVOKE ALL ON TABLE public.recruitment_applications FROM PUBLIC, anon, authenticated;

-- recruitment_assessments
ALTER TABLE public.recruitment_assessments ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "recruitment_assessments_insert_tenant" ON public.recruitment_assessments;
DROP POLICY IF EXISTS "recruitment_assessments_select_tenant" ON public.recruitment_assessments;
DROP POLICY IF EXISTS recruitment_assessments_deny_direct ON public.recruitment_assessments;
CREATE POLICY recruitment_assessments_deny_direct ON public.recruitment_assessments
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
REVOKE ALL ON TABLE public.recruitment_assessments FROM PUBLIC, anon, authenticated;

-- recruitment_check_intents
ALTER TABLE public.recruitment_check_intents ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "recruitment_check_intents_insert_tenant" ON public.recruitment_check_intents;
DROP POLICY IF EXISTS "recruitment_check_intents_select_tenant" ON public.recruitment_check_intents;
DROP POLICY IF EXISTS recruitment_check_intents_deny_direct ON public.recruitment_check_intents;
CREATE POLICY recruitment_check_intents_deny_direct ON public.recruitment_check_intents
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
REVOKE ALL ON TABLE public.recruitment_check_intents FROM PUBLIC, anon, authenticated;

-- recruitment_checks
ALTER TABLE public.recruitment_checks ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "recruitment_checks_insert_tenant" ON public.recruitment_checks;
DROP POLICY IF EXISTS "recruitment_checks_select_tenant" ON public.recruitment_checks;
DROP POLICY IF EXISTS recruitment_checks_deny_direct ON public.recruitment_checks;
CREATE POLICY recruitment_checks_deny_direct ON public.recruitment_checks
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
REVOKE ALL ON TABLE public.recruitment_checks FROM PUBLIC, anon, authenticated;

-- recruitment_decisions
ALTER TABLE public.recruitment_decisions ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "recruitment_decisions_insert_tenant" ON public.recruitment_decisions;
DROP POLICY IF EXISTS "recruitment_decisions_select_tenant" ON public.recruitment_decisions;
DROP POLICY IF EXISTS recruitment_decisions_deny_direct ON public.recruitment_decisions;
CREATE POLICY recruitment_decisions_deny_direct ON public.recruitment_decisions
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
REVOKE ALL ON TABLE public.recruitment_decisions FROM PUBLIC, anon, authenticated;

-- recruitment_employment_conversions
ALTER TABLE public.recruitment_employment_conversions ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "recruitment_conversions_insert_tenant" ON public.recruitment_employment_conversions;
DROP POLICY IF EXISTS "recruitment_conversions_select_tenant" ON public.recruitment_employment_conversions;
DROP POLICY IF EXISTS "recruitment_conversions_update_tenant" ON public.recruitment_employment_conversions;
DROP POLICY IF EXISTS recruitment_employment_conversions_deny_direct ON public.recruitment_employment_conversions;
CREATE POLICY recruitment_employment_conversions_deny_direct ON public.recruitment_employment_conversions
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
REVOKE ALL ON TABLE public.recruitment_employment_conversions FROM PUBLIC, anon, authenticated;

-- recruitment_employment_relationships
ALTER TABLE public.recruitment_employment_relationships ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "recruitment_employment_insert_tenant" ON public.recruitment_employment_relationships;
DROP POLICY IF EXISTS "recruitment_employment_select_tenant" ON public.recruitment_employment_relationships;
DROP POLICY IF EXISTS recruitment_employment_relationships_deny_direct ON public.recruitment_employment_relationships;
CREATE POLICY recruitment_employment_relationships_deny_direct ON public.recruitment_employment_relationships
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
REVOKE ALL ON TABLE public.recruitment_employment_relationships FROM PUBLIC, anon, authenticated;

-- recruitment_offer_deliveries
ALTER TABLE public.recruitment_offer_deliveries ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "recruitment_offer_deliveries_insert_tenant" ON public.recruitment_offer_deliveries;
DROP POLICY IF EXISTS "recruitment_offer_deliveries_select_tenant" ON public.recruitment_offer_deliveries;
DROP POLICY IF EXISTS recruitment_offer_deliveries_deny_direct ON public.recruitment_offer_deliveries;
CREATE POLICY recruitment_offer_deliveries_deny_direct ON public.recruitment_offer_deliveries
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
REVOKE ALL ON TABLE public.recruitment_offer_deliveries FROM PUBLIC, anon, authenticated;

-- recruitment_offer_operation_intents
ALTER TABLE public.recruitment_offer_operation_intents ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "recruitment_offer_intents_insert_tenant" ON public.recruitment_offer_operation_intents;
DROP POLICY IF EXISTS "recruitment_offer_intents_select_tenant" ON public.recruitment_offer_operation_intents;
DROP POLICY IF EXISTS recruitment_offer_operation_intents_deny_direct ON public.recruitment_offer_operation_intents;
CREATE POLICY recruitment_offer_operation_intents_deny_direct ON public.recruitment_offer_operation_intents
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
REVOKE ALL ON TABLE public.recruitment_offer_operation_intents FROM PUBLIC, anon, authenticated;

-- recruitment_offers
ALTER TABLE public.recruitment_offers ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "recruitment_offers_insert_tenant" ON public.recruitment_offers;
DROP POLICY IF EXISTS "recruitment_offers_select_tenant" ON public.recruitment_offers;
DROP POLICY IF EXISTS "recruitment_offers_update_tenant" ON public.recruitment_offers;
DROP POLICY IF EXISTS recruitment_offers_deny_direct ON public.recruitment_offers;
CREATE POLICY recruitment_offers_deny_direct ON public.recruitment_offers
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
REVOKE ALL ON TABLE public.recruitment_offers FROM PUBLIC, anon, authenticated;

-- recruitment_operation_intents
ALTER TABLE public.recruitment_operation_intents ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "recruitment_operation_intents_insert_tenant" ON public.recruitment_operation_intents;
DROP POLICY IF EXISTS "recruitment_operation_intents_select_tenant" ON public.recruitment_operation_intents;
DROP POLICY IF EXISTS recruitment_operation_intents_deny_direct ON public.recruitment_operation_intents;
CREATE POLICY recruitment_operation_intents_deny_direct ON public.recruitment_operation_intents
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
REVOKE ALL ON TABLE public.recruitment_operation_intents FROM PUBLIC, anon, authenticated;

-- recruitment_policy_intents
ALTER TABLE public.recruitment_policy_intents ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "recruitment_policy_intents_insert_tenant" ON public.recruitment_policy_intents;
DROP POLICY IF EXISTS "recruitment_policy_intents_select_tenant" ON public.recruitment_policy_intents;
DROP POLICY IF EXISTS recruitment_policy_intents_deny_direct ON public.recruitment_policy_intents;
CREATE POLICY recruitment_policy_intents_deny_direct ON public.recruitment_policy_intents
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
REVOKE ALL ON TABLE public.recruitment_policy_intents FROM PUBLIC, anon, authenticated;

-- recruitment_policy_versions
ALTER TABLE public.recruitment_policy_versions ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "recruitment_policy_versions_insert_tenant" ON public.recruitment_policy_versions;
DROP POLICY IF EXISTS "recruitment_policy_versions_select_tenant" ON public.recruitment_policy_versions;
DROP POLICY IF EXISTS recruitment_policy_versions_deny_direct ON public.recruitment_policy_versions;
CREATE POLICY recruitment_policy_versions_deny_direct ON public.recruitment_policy_versions
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
REVOKE ALL ON TABLE public.recruitment_policy_versions FROM PUBLIC, anon, authenticated;

-- recruitment_requisitions
ALTER TABLE public.recruitment_requisitions ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "recruitment_requisitions_insert_tenant" ON public.recruitment_requisitions;
DROP POLICY IF EXISTS "recruitment_requisitions_select_tenant" ON public.recruitment_requisitions;
DROP POLICY IF EXISTS "recruitment_requisitions_update_tenant" ON public.recruitment_requisitions;
DROP POLICY IF EXISTS recruitment_requisitions_deny_direct ON public.recruitment_requisitions;
CREATE POLICY recruitment_requisitions_deny_direct ON public.recruitment_requisitions
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
REVOKE ALL ON TABLE public.recruitment_requisitions FROM PUBLIC, anon, authenticated;

-- valuation_policy_versions
ALTER TABLE public.valuation_policy_versions ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "valuation_policy_versions_delete_tenant" ON public.valuation_policy_versions;
DROP POLICY IF EXISTS "valuation_policy_versions_insert_tenant" ON public.valuation_policy_versions;
DROP POLICY IF EXISTS "valuation_policy_versions_select_tenant" ON public.valuation_policy_versions;
DROP POLICY IF EXISTS valuation_policy_versions_deny_direct ON public.valuation_policy_versions;
CREATE POLICY valuation_policy_versions_deny_direct ON public.valuation_policy_versions
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
REVOKE ALL ON TABLE public.valuation_policy_versions FROM PUBLIC, anon, authenticated;

COMMIT;
