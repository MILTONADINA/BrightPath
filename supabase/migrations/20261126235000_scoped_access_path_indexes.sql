-- INV-TENANCY-030 (feature 14 FR-007), gate [73]: scoped access-path indexes.
--
-- A whole-chain replay reviewed with the content-based population (every
-- migration not in the 264 files pinned at 68076acae8) found 227 reviewed
-- tables without an index leading with their scope columns
-- (docs/evidence/gate73-migration-review-debt-20261126.md, INDEX_MISSING).
-- This migration adds, with static statements only:
--   (tenant_id, organization_id) for the 215 school-scoped tables, and
--   (tenant_id)                  for the 11 tenant-only tables.
--
-- Not indexed here: public.organizations_type_backup_20261117, a backup copy
-- made by 20261117180000_organization_leaf_type_check.sql. Whether to drop or
-- to index that table is a separate decision and is left open.
--
-- No table, column, policy, grant or trigger is created or changed. RLS is
-- untouched. Every statement is CREATE INDEX IF NOT EXISTS, so a second
-- application is a no-op.
--
-- Forward recovery: the indexes are additive and carry no data; dropping them
-- (DROP INDEX IF EXISTS public.<table>_tenant_org_idx / public.<table>_tenant_idx
-- for the tables listed below) restores the previous schema exactly.
--
-- Write cost: most of these tables already have an index leading with
-- tenant_id (often a unique key); the composite adds one index per insert.
-- Plain CREATE INDEX takes a SHARE lock on each table while it builds; these
-- tables are new feature tables, so the build is expected to be short.

-- School-scoped tables: (tenant_id, organization_id).
CREATE INDEX IF NOT EXISTS access_custom_roles_tenant_org_idx ON public.access_custom_roles (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS access_exit_fences_tenant_org_idx ON public.access_exit_fences (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS access_grant_deliveries_tenant_org_idx ON public.access_grant_deliveries (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS access_grant_events_tenant_org_idx ON public.access_grant_events (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS activity_event_versions_tenant_org_idx ON public.activity_event_versions (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS activity_result_versions_tenant_org_idx ON public.activity_result_versions (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS admission_lead_conversions_tenant_org_idx ON public.admission_lead_conversions (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS admission_outbox_tenant_org_idx ON public.admission_outbox (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS aid_appeal_decisions_tenant_org_idx ON public.aid_appeal_decisions (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS aid_appeals_tenant_org_idx ON public.aid_appeals (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS aid_applications_tenant_org_idx ON public.aid_applications (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS aid_policies_tenant_org_idx ON public.aid_policies (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS alumni_event_accommodation_bases_tenant_org_idx ON public.alumni_event_accommodation_bases (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS alumni_event_accommodations_tenant_org_idx ON public.alumni_event_accommodations (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS alumni_event_attendance_decisions_tenant_org_idx ON public.alumni_event_attendance_decisions (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS alumni_event_check_ins_tenant_org_idx ON public.alumni_event_check_ins (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS alumni_event_reservation_transitions_tenant_org_idx ON public.alumni_event_reservation_transitions (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS alumni_wire_attempts_tenant_org_idx ON public.alumni_wire_attempts (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS asset_acquisitions_tenant_org_idx ON public.asset_acquisitions (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS asset_condition_events_tenant_org_idx ON public.asset_condition_events (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS asset_custody_events_tenant_org_idx ON public.asset_custody_events (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS asset_custody_handover_outcomes_tenant_org_idx ON public.asset_custody_handover_outcomes (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS asset_disposal_evidence_tenant_org_idx ON public.asset_disposal_evidence (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS asset_handover_acks_tenant_org_idx ON public.asset_handover_acks (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS assignment_audience_members_tenant_org_idx ON public.assignment_audience_members (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS assignment_deliveries_tenant_org_idx ON public.assignment_deliveries (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS assignment_extensions_tenant_org_idx ON public.assignment_extensions (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS assignment_lateness_facts_tenant_org_idx ON public.assignment_lateness_facts (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS assignment_publications_tenant_org_idx ON public.assignment_publications (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS assignment_result_reads_tenant_org_idx ON public.assignment_result_reads (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS assignment_results_tenant_org_idx ON public.assignment_results (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS assignment_versions_tenant_org_idx ON public.assignment_versions (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS audit_disclosure_receipts_tenant_org_idx ON public.audit_disclosure_receipts (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS audit_export_snapshots_tenant_org_idx ON public.audit_export_snapshots (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS audit_search_snapshots_tenant_org_idx ON public.audit_search_snapshots (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS boarding_handover_disputes_tenant_org_idx ON public.boarding_handover_disputes (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS boarding_occupancy_observations_tenant_org_idx ON public.boarding_occupancy_observations (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS boarding_roll_call_entries_tenant_org_idx ON public.boarding_roll_call_entries (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS boarding_roll_call_submissions_tenant_org_idx ON public.boarding_roll_call_submissions (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS boarding_roll_calls_tenant_org_idx ON public.boarding_roll_calls (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS capstone_rules_tenant_org_idx ON public.capstone_rules (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS clinic_visit_intents_tenant_org_idx ON public.clinic_visit_intents (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS clinical_medication_administrations_tenant_org_idx ON public.clinical_medication_administrations (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS clinical_screening_observations_tenant_org_idx ON public.clinical_screening_observations (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS competency_outcome_invalidations_tenant_org_idx ON public.competency_outcome_invalidations (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS conduct_appeals_tenant_org_idx ON public.conduct_appeals (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS conduct_conflict_checks_tenant_org_idx ON public.conduct_conflict_checks (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS conduct_evidence_items_tenant_org_idx ON public.conduct_evidence_items (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS conduct_investigations_tenant_org_idx ON public.conduct_investigations (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS conduct_policy_versions_tenant_org_idx ON public.conduct_policy_versions (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS conduct_purpose_grants_tenant_org_idx ON public.conduct_purpose_grants (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS conduct_restorations_tenant_org_idx ON public.conduct_restorations (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS counseling_case_note_versions_tenant_org_idx ON public.counseling_case_note_versions (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS counseling_safety_actions_tenant_org_idx ON public.counseling_safety_actions (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS counseling_support_plans_tenant_org_idx ON public.counseling_support_plans (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS decision_vocabularies_tenant_org_idx ON public.decision_vocabularies (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS employment_appeal_events_tenant_org_idx ON public.employment_appeal_events (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS employment_appeals_tenant_org_idx ON public.employment_appeals (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS employment_complaint_events_tenant_org_idx ON public.employment_complaint_events (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS employment_exit_work_items_tenant_org_idx ON public.employment_exit_work_items (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS employment_findings_tenant_org_idx ON public.employment_findings (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS employment_investigations_tenant_org_idx ON public.employment_investigations (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS employment_redundancy_proposals_tenant_org_idx ON public.employment_redundancy_proposals (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS employment_restorations_tenant_org_idx ON public.employment_restorations (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS employment_term_notices_tenant_org_idx ON public.employment_term_notices (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS employment_term_versions_tenant_org_idx ON public.employment_term_versions (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS employment_transitions_tenant_org_idx ON public.employment_transitions (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS evidence_holds_tenant_org_idx ON public.evidence_holds (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS examiner_appointments_tenant_org_idx ON public.examiner_appointments (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS examiner_rules_tenant_org_idx ON public.examiner_rules (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS export_artifacts_tenant_org_idx ON public.export_artifacts (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS export_recipients_tenant_org_idx ON public.export_recipients (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS export_snapshot_members_tenant_org_idx ON public.export_snapshot_members (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS external_recipients_tenant_org_idx ON public.external_recipients (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS facility_work_order_events_tenant_org_idx ON public.facility_work_order_events (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS feature_phone_checkins_tenant_org_idx ON public.feature_phone_checkins (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS file_cleanup_attempts_tenant_org_idx ON public.file_cleanup_attempts (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS file_objects_tenant_org_idx ON public.file_objects (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS file_reservations_tenant_org_idx ON public.file_reservations (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS file_scan_evidence_tenant_org_idx ON public.file_scan_evidence (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS finance_approval_policy_approvals_tenant_org_idx ON public.finance_approval_policy_approvals (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS finance_exports_tenant_org_idx ON public.finance_exports (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS finance_payment_dispute_events_tenant_org_idx ON public.finance_payment_dispute_events (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS finance_writeoff_approvals_tenant_org_idx ON public.finance_writeoff_approvals (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS hr_employment_versions_tenant_org_idx ON public.hr_employment_versions (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS hr_linkages_tenant_org_idx ON public.hr_linkages (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS ict_admin_intents_tenant_org_idx ON public.ict_admin_intents (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS ict_support_ticket_intents_tenant_org_idx ON public.ict_support_ticket_intents (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS identity_context_selections_tenant_org_idx ON public.identity_context_selections (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS institution_thank_you_messages_tenant_org_idx ON public.institution_thank_you_messages (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS integration_oauth_starts_tenant_org_idx ON public.integration_oauth_starts (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS job_gate_decisions_tenant_org_idx ON public.job_gate_decisions (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS learner_batch_item_supersessions_tenant_org_idx ON public.learner_batch_item_supersessions (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS learner_batch_items_tenant_org_idx ON public.learner_batch_items (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS learner_relationship_outbox_tenant_org_idx ON public.learner_relationship_outbox (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS learner_relationship_versions_tenant_org_idx ON public.learner_relationship_versions (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS leave_balance_ledger_tenant_org_idx ON public.leave_balance_ledger (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS leave_decisions_tenant_org_idx ON public.leave_decisions (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS leave_evidence_tenant_org_idx ON public.leave_evidence (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS ledger_correction_decisions_tenant_org_idx ON public.ledger_correction_decisions (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS library_fine_appeals_tenant_org_idx ON public.library_fine_appeals (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS library_fine_obligation_corrections_tenant_org_idx ON public.library_fine_obligation_corrections (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS library_fine_obligations_tenant_org_idx ON public.library_fine_obligations (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS library_intent_conflicts_tenant_org_idx ON public.library_intent_conflicts (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS library_intents_tenant_org_idx ON public.library_intents (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS library_loss_facts_tenant_org_idx ON public.library_loss_facts (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS lms_accommodation_partitions_tenant_org_idx ON public.lms_accommodation_partitions (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS lms_answer_entries_tenant_org_idx ON public.lms_answer_entries (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS lms_answer_key_partitions_tenant_org_idx ON public.lms_answer_key_partitions (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS lms_assignment_attempts_tenant_org_idx ON public.lms_assignment_attempts (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS lms_assignment_policy_versions_tenant_org_idx ON public.lms_assignment_policy_versions (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS lms_assignment_transitions_tenant_org_idx ON public.lms_assignment_transitions (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS lms_attempt_authorizations_tenant_org_idx ON public.lms_attempt_authorizations (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS lms_attempt_receipts_tenant_org_idx ON public.lms_attempt_receipts (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS lms_attempt_transitions_tenant_org_idx ON public.lms_attempt_transitions (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS lms_attempt_versions_tenant_org_idx ON public.lms_attempt_versions (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS lms_forum_transitions_tenant_org_idx ON public.lms_forum_transitions (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS lms_lateness_consequences_tenant_org_idx ON public.lms_lateness_consequences (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS lms_lateness_facts_tenant_org_idx ON public.lms_lateness_facts (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS lms_material_guardian_grants_tenant_org_idx ON public.lms_material_guardian_grants (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS lms_material_publication_versions_tenant_org_idx ON public.lms_material_publication_versions (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS lms_moderation_partitions_tenant_org_idx ON public.lms_moderation_partitions (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS lms_question_explanations_tenant_org_idx ON public.lms_question_explanations (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS lms_question_keys_tenant_org_idx ON public.lms_question_keys (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS lms_quiz_audit_events_tenant_org_idx ON public.lms_quiz_audit_events (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS lms_quiz_cohort_members_tenant_org_idx ON public.lms_quiz_cohort_members (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS lms_research_partitions_tenant_org_idx ON public.lms_research_partitions (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS lms_submission_receipts_tenant_org_idx ON public.lms_submission_receipts (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS maintenance_acceptances_tenant_org_idx ON public.maintenance_acceptances (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS manual_emergency_leave_records_tenant_org_idx ON public.manual_emergency_leave_records (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS operation_effect_transitions_tenant_org_idx ON public.operation_effect_transitions (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS participation_contests_tenant_org_idx ON public.participation_contests (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS payroll_time_inputs_tenant_org_idx ON public.payroll_time_inputs (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS performance_assessment_appeals_tenant_org_idx ON public.performance_assessment_appeals (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS performance_assessment_responses_tenant_org_idx ON public.performance_assessment_responses (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS performance_assessment_versions_tenant_org_idx ON public.performance_assessment_versions (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS performance_assessments_tenant_org_idx ON public.performance_assessments (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS placement_assessment_components_tenant_org_idx ON public.placement_assessment_components (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS placement_assessment_schema_components_tenant_org_idx ON public.placement_assessment_schema_components (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS placement_assessment_schemas_tenant_org_idx ON public.placement_assessment_schemas (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS placement_case_routes_tenant_org_idx ON public.placement_case_routes (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS placement_conflict_declarations_tenant_org_idx ON public.placement_conflict_declarations (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS placement_evidence_records_tenant_org_idx ON public.placement_evidence_records (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS placement_log_attestations_tenant_org_idx ON public.placement_log_attestations (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS placement_log_dispute_resolutions_tenant_org_idx ON public.placement_log_dispute_resolutions (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS placement_log_disputes_tenant_org_idx ON public.placement_log_disputes (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS placement_log_evidence_tenant_org_idx ON public.placement_log_evidence (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS placement_outcomes_tenant_org_idx ON public.placement_outcomes (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS placement_supervisor_assignments_tenant_org_idx ON public.placement_supervisor_assignments (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS privacy_incident_scopes_tenant_org_idx ON public.privacy_incident_scopes (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS progression_reentries_tenant_org_idx ON public.progression_reentries (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS provider_callback_reconciliations_tenant_org_idx ON public.provider_callback_reconciliations (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS recognition_audience_history_tenant_org_idx ON public.recognition_audience_history (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS recognition_awards_tenant_org_idx ON public.recognition_awards (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS recruitment_accommodations_tenant_org_idx ON public.recruitment_accommodations (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS recruitment_appeals_tenant_org_idx ON public.recruitment_appeals (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS recruitment_application_intents_tenant_org_idx ON public.recruitment_application_intents (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS recruitment_check_intents_tenant_org_idx ON public.recruitment_check_intents (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS recruitment_offer_deliveries_tenant_org_idx ON public.recruitment_offer_deliveries (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS recruitment_offer_operation_intents_tenant_org_idx ON public.recruitment_offer_operation_intents (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS recruitment_operation_intents_tenant_org_idx ON public.recruitment_operation_intents (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS recruitment_policy_intents_tenant_org_idx ON public.recruitment_policy_intents (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS research_calendar_intervals_tenant_org_idx ON public.research_calendar_intervals (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS research_capability_grants_tenant_org_idx ON public.research_capability_grants (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS research_collection_events_tenant_org_idx ON public.research_collection_events (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS research_correction_cycles_tenant_org_idx ON public.research_correction_cycles (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS research_data_grants_tenant_org_idx ON public.research_data_grants (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS research_defence_records_tenant_org_idx ON public.research_defence_records (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS research_draft_objects_tenant_org_idx ON public.research_draft_objects (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS research_ethics_approvals_tenant_org_idx ON public.research_ethics_approvals (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS research_examination_decisions_tenant_org_idx ON public.research_examination_decisions (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS research_panel_members_tenant_org_idx ON public.research_panel_members (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS research_progress_records_tenant_org_idx ON public.research_progress_records (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS research_progress_rules_tenant_org_idx ON public.research_progress_rules (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS research_proposal_reviews_tenant_org_idx ON public.research_proposal_reviews (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS research_proposal_versions_tenant_org_idx ON public.research_proposal_versions (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS research_publication_records_tenant_org_idx ON public.research_publication_records (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS research_reminder_consents_tenant_org_idx ON public.research_reminder_consents (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS research_reminder_rules_tenant_org_idx ON public.research_reminder_rules (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS research_reminders_tenant_org_idx ON public.research_reminders (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS research_results_tenant_org_idx ON public.research_results (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS research_review_corrections_tenant_org_idx ON public.research_review_corrections (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS research_review_receipts_tenant_org_idx ON public.research_review_receipts (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS research_thesis_submissions_tenant_org_idx ON public.research_thesis_submissions (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS rights_export_capabilities_tenant_org_idx ON public.rights_export_capabilities (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS scheduled_shifts_tenant_org_idx ON public.scheduled_shifts (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS security_incident_evidence_versions_tenant_org_idx ON public.security_incident_evidence_versions (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS staff_research_qualifications_tenant_org_idx ON public.staff_research_qualifications (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS statement_receipt_deliveries_tenant_org_idx ON public.statement_receipt_deliveries (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS stock_corrections_tenant_org_idx ON public.stock_corrections (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS stock_counts_tenant_org_idx ON public.stock_counts (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS stock_variances_tenant_org_idx ON public.stock_variances (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS supervision_rules_tenant_org_idx ON public.supervision_rules (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS supervisor_assignments_tenant_org_idx ON public.supervisor_assignments (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS supervisor_conflict_declarations_tenant_org_idx ON public.supervisor_conflict_declarations (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS sync_operation_intents_tenant_org_idx ON public.sync_operation_intents (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS sync_retained_reports_tenant_org_idx ON public.sync_retained_reports (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS tertiary_course_reservations_tenant_org_idx ON public.tertiary_course_reservations (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS tertiary_offering_publications_tenant_org_idx ON public.tertiary_offering_publications (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS tertiary_offering_sections_tenant_org_idx ON public.tertiary_offering_sections (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS tertiary_prerequisite_decisions_tenant_org_idx ON public.tertiary_prerequisite_decisions (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS tertiary_registration_aggregates_tenant_org_idx ON public.tertiary_registration_aggregates (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS tertiary_registration_transitions_tenant_org_idx ON public.tertiary_registration_transitions (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS tertiary_section_allocations_tenant_org_idx ON public.tertiary_section_allocations (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS tertiary_waitlist_positions_tenant_org_idx ON public.tertiary_waitlist_positions (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS timesheet_entries_tenant_org_idx ON public.timesheet_entries (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS timesheet_versions_tenant_org_idx ON public.timesheet_versions (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS timesheets_tenant_org_idx ON public.timesheets (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS timetable_deliveries_tenant_org_idx ON public.timetable_deliveries (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS timetable_withdrawals_tenant_org_idx ON public.timetable_withdrawals (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS university_exam_conflict_declarations_tenant_org_idx ON public.university_exam_conflict_declarations (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS webhook_mutation_intents_tenant_org_idx ON public.webhook_mutation_intents (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS webhook_signing_keys_tenant_org_idx ON public.webhook_signing_keys (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS webhook_verification_challenges_tenant_org_idx ON public.webhook_verification_challenges (tenant_id, organization_id);
CREATE INDEX IF NOT EXISTS work_schedule_versions_tenant_org_idx ON public.work_schedule_versions (tenant_id, organization_id);

-- Tenant-only tables: (tenant_id).
CREATE INDEX IF NOT EXISTS abuse_budget_counters_tenant_idx ON public.abuse_budget_counters (tenant_id);
CREATE INDEX IF NOT EXISTS audit_chain_checkpoints_tenant_idx ON public.audit_chain_checkpoints (tenant_id);
CREATE INDEX IF NOT EXISTS audit_chain_heads_tenant_idx ON public.audit_chain_heads (tenant_id);
CREATE INDEX IF NOT EXISTS audit_tombstones_tenant_idx ON public.audit_tombstones (tenant_id);
CREATE INDEX IF NOT EXISTS audit_verification_runs_tenant_idx ON public.audit_verification_runs (tenant_id);
CREATE INDEX IF NOT EXISTS ict_device_backfill_quarantine_tenant_idx ON public.ict_device_backfill_quarantine (tenant_id);
CREATE INDEX IF NOT EXISTS ict_support_ticket_backfill_quarantine_tenant_idx ON public.ict_support_ticket_backfill_quarantine (tenant_id);
CREATE INDEX IF NOT EXISTS library_copy_custody_tenant_idx ON public.library_copy_custody (tenant_id);
CREATE INDEX IF NOT EXISTS library_licence_seats_tenant_idx ON public.library_licence_seats (tenant_id);
CREATE INDEX IF NOT EXISTS university_exam_publication_notifications_tenant_idx ON public.university_exam_publication_notifications (tenant_id);
CREATE INDEX IF NOT EXISTS university_exam_schedule_version_slots_tenant_idx ON public.university_exam_schedule_version_slots (tenant_id);
