-- op-rls (2026-11-18): close the migration RLS lint honestly.
-- Decisions and evidence per table: workers/stage3/rls-classification.md
-- (owner workspace). CLAUDE.md rule 5: omission is never a wildcard.
--
-- Part 1. Tenant tables that had RLS enabled but no policy (no-policy): an
-- explicit constant-deny policy for the client roles. Backend access stays the
-- NestJS service_role path, which predicates tenant_id + organization_id.
--
-- Part 2. transition_records: the permissive school SELECT policy named no
-- tenant (open-policy). It now requires the caller's tenant AND an active
-- membership of the record's leaf school (ADR-006).
--
-- Part 3. Closed catalogue classes (no tenant_id by declared class; scope is
-- server-derived; NestJS service_role only; independently reviewed and listed
-- in scripts/migration-rls-control-plane-allowlist.json). commercial_offers is
-- re-asserted here too but becomes tenant-scoped in 20261118160001:
--   IDENTITY_CONTROL_PLANE:
--     auth_abuse_budgets, auth_ceremonies, auth_ceremony_effects, auth_ceremony_events
--     auth_mfa_elevations, bff_ceremony_attempts, bff_ceremony_failures, bff_ceremony_links
--     mfa_factor_bindings
--   PLATFORM_CONTROL_PLANE:
--     audit_integrity_leases, control_plane_audit_facts, country_profile_catalogue_events
--     diagnostics_profiles, entitlement_operation_maps, exchange_connections, exchange_schema_versions
--     job_retention_policies, job_schedule_policies, job_schedule_runs, lms_measurement_evidence
--     locale_admissions, manifest_transitions, operation_evidence_links, operational_signal_drops
--     operational_signal_events, performance_budgets, platform_audit_log, platform_grant_revocations
--     privacy_incident_access_grants, privacy_incident_events, privacy_incidents, profile_cells
--     provider_operation_contracts, release_activations, release_labels, release_manifests
--     release_profile_operation_admission, release_receipts, signal_inventories, ux_evidence_records
--     webhook_retention_policies
--   GLOBAL_REFERENCE:
--     country_profile_versions, institution_schema_variants, webhook_event_types
-- For each, RLS is (re)asserted and every privilege of PUBLIC, anon and
-- authenticated is revoked, so the deny-direct policy is defence in depth
-- behind an absent grant. Idempotent; no data is changed.
BEGIN;

DROP POLICY IF EXISTS institution_message_consents_deny_direct ON public.institution_message_consents;
CREATE POLICY institution_message_consents_deny_direct ON public.institution_message_consents
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
REVOKE ALL ON TABLE public.institution_message_consents FROM PUBLIC, anon, authenticated;

DROP POLICY IF EXISTS institution_outcome_approvals_deny_direct ON public.institution_outcome_approvals;
CREATE POLICY institution_outcome_approvals_deny_direct ON public.institution_outcome_approvals
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
REVOKE ALL ON TABLE public.institution_outcome_approvals FROM PUBLIC, anon, authenticated;

DROP POLICY IF EXISTS institution_source_claims_deny_direct ON public.institution_source_claims;
CREATE POLICY institution_source_claims_deny_direct ON public.institution_source_claims
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
REVOKE ALL ON TABLE public.institution_source_claims FROM PUBLIC, anon, authenticated;

DROP POLICY IF EXISTS institution_thank_you_messages_deny_direct ON public.institution_thank_you_messages;
CREATE POLICY institution_thank_you_messages_deny_direct ON public.institution_thank_you_messages
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
REVOKE ALL ON TABLE public.institution_thank_you_messages FROM PUBLIC, anon, authenticated;

DROP POLICY IF EXISTS organizations_type_backup_20261117_deny_direct ON public.organizations_type_backup_20261117;
CREATE POLICY organizations_type_backup_20261117_deny_direct ON public.organizations_type_backup_20261117
  FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
REVOKE ALL ON TABLE public.organizations_type_backup_20261117 FROM PUBLIC, anon, authenticated;

DROP POLICY IF EXISTS transition_records_school_select ON public.transition_records;
CREATE POLICY transition_records_school_select ON public.transition_records
  FOR SELECT TO authenticated
  USING (
    tenant_id = (SELECT public.get_user_tenant_id())
    AND app_private.is_active_org_member(organization_id)
  );

ALTER TABLE public.auth_abuse_budgets ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.auth_abuse_budgets FROM PUBLIC, anon, authenticated;
ALTER TABLE public.auth_ceremonies ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.auth_ceremonies FROM PUBLIC, anon, authenticated;
ALTER TABLE public.auth_ceremony_effects ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.auth_ceremony_effects FROM PUBLIC, anon, authenticated;
ALTER TABLE public.auth_ceremony_events ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.auth_ceremony_events FROM PUBLIC, anon, authenticated;
ALTER TABLE public.auth_mfa_elevations ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.auth_mfa_elevations FROM PUBLIC, anon, authenticated;
ALTER TABLE public.bff_ceremony_attempts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.bff_ceremony_attempts FROM PUBLIC, anon, authenticated;
ALTER TABLE public.bff_ceremony_failures ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.bff_ceremony_failures FROM PUBLIC, anon, authenticated;
ALTER TABLE public.bff_ceremony_links ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.bff_ceremony_links FROM PUBLIC, anon, authenticated;
ALTER TABLE public.mfa_factor_bindings ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.mfa_factor_bindings FROM PUBLIC, anon, authenticated;
ALTER TABLE public.audit_integrity_leases ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.audit_integrity_leases FROM PUBLIC, anon, authenticated;
ALTER TABLE public.commercial_offers ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.commercial_offers FROM PUBLIC, anon, authenticated;
ALTER TABLE public.control_plane_audit_facts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.control_plane_audit_facts FROM PUBLIC, anon, authenticated;
ALTER TABLE public.country_profile_catalogue_events ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.country_profile_catalogue_events FROM PUBLIC, anon, authenticated;
ALTER TABLE public.diagnostics_profiles ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.diagnostics_profiles FROM PUBLIC, anon, authenticated;
ALTER TABLE public.entitlement_operation_maps ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.entitlement_operation_maps FROM PUBLIC, anon, authenticated;
ALTER TABLE public.exchange_connections ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.exchange_connections FROM PUBLIC, anon, authenticated;
ALTER TABLE public.exchange_schema_versions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.exchange_schema_versions FROM PUBLIC, anon, authenticated;
ALTER TABLE public.job_retention_policies ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.job_retention_policies FROM PUBLIC, anon, authenticated;
ALTER TABLE public.job_schedule_policies ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.job_schedule_policies FROM PUBLIC, anon, authenticated;
ALTER TABLE public.job_schedule_runs ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.job_schedule_runs FROM PUBLIC, anon, authenticated;
ALTER TABLE public.lms_measurement_evidence ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.lms_measurement_evidence FROM PUBLIC, anon, authenticated;
ALTER TABLE public.locale_admissions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.locale_admissions FROM PUBLIC, anon, authenticated;
ALTER TABLE public.manifest_transitions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.manifest_transitions FROM PUBLIC, anon, authenticated;
ALTER TABLE public.operation_evidence_links ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.operation_evidence_links FROM PUBLIC, anon, authenticated;
ALTER TABLE public.operational_signal_drops ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.operational_signal_drops FROM PUBLIC, anon, authenticated;
ALTER TABLE public.operational_signal_events ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.operational_signal_events FROM PUBLIC, anon, authenticated;
ALTER TABLE public.performance_budgets ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.performance_budgets FROM PUBLIC, anon, authenticated;
ALTER TABLE public.platform_audit_log ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.platform_audit_log FROM PUBLIC, anon, authenticated;
ALTER TABLE public.platform_grant_revocations ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.platform_grant_revocations FROM PUBLIC, anon, authenticated;
ALTER TABLE public.privacy_incident_access_grants ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.privacy_incident_access_grants FROM PUBLIC, anon, authenticated;
ALTER TABLE public.privacy_incident_events ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.privacy_incident_events FROM PUBLIC, anon, authenticated;
ALTER TABLE public.privacy_incidents ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.privacy_incidents FROM PUBLIC, anon, authenticated;
ALTER TABLE public.profile_cells ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.profile_cells FROM PUBLIC, anon, authenticated;
ALTER TABLE public.provider_operation_contracts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.provider_operation_contracts FROM PUBLIC, anon, authenticated;
ALTER TABLE public.release_activations ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.release_activations FROM PUBLIC, anon, authenticated;
ALTER TABLE public.release_labels ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.release_labels FROM PUBLIC, anon, authenticated;
ALTER TABLE public.release_manifests ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.release_manifests FROM PUBLIC, anon, authenticated;
ALTER TABLE public.release_profile_operation_admission ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.release_profile_operation_admission FROM PUBLIC, anon, authenticated;
ALTER TABLE public.release_receipts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.release_receipts FROM PUBLIC, anon, authenticated;
ALTER TABLE public.signal_inventories ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.signal_inventories FROM PUBLIC, anon, authenticated;
ALTER TABLE public.ux_evidence_records ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.ux_evidence_records FROM PUBLIC, anon, authenticated;
ALTER TABLE public.webhook_retention_policies ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.webhook_retention_policies FROM PUBLIC, anon, authenticated;
ALTER TABLE public.country_profile_versions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.country_profile_versions FROM PUBLIC, anon, authenticated;
ALTER TABLE public.institution_schema_variants ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.institution_schema_variants FROM PUBLIC, anon, authenticated;
ALTER TABLE public.webhook_event_types ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.webhook_event_types FROM PUBLIC, anon, authenticated;

COMMIT;
