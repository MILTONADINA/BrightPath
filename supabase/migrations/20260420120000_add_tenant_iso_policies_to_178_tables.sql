-- Migration: Add tenant-isolation policies to the 178 tables where RLS
--            was enabled in 20260419200000 without any policy yet.
-- Date: 2026-04-20
-- Prior context: memory/project_rls_gap_finding.md
--
-- Phase 1 (commit 49ab32ca) enabled RLS on 182 tables with no policies,
-- giving them a safe deny-all default. That works because:
--   - backend queries through Prisma (BYPASSRLS), unaffected
--   - portal + marketing don't issue direct supabase.from() calls, so no
--     client path relied on these tables
--
-- Phase 2 (this migration) adds the real policies so that when a future
-- feature DOES need direct PostgREST reads (e.g. Supabase Studio, a
-- realtime subscription, or an offline sync client), the right rows come
-- back. Pattern per category:
--
--   Tenant-scoped (178 tables with tenant_id column):
--     FOR ALL USING (tenant_id = public.get_user_tenant_id()
--                    OR public.is_platform_admin())
--     WITH CHECK (same predicate)
--
--   Platform global (policy_templates):
--     FOR SELECT USING (true)         -- any authenticated user can read
--     FOR ALL    USING (public.is_platform_admin()) WITH CHECK (...)
--
-- Helper functions (get_user_tenant_id, is_platform_admin) are defined
-- in 20260117000008_comprehensive_rls.sql. They use SELECT auth.uid().

BEGIN;

-- ============================================================
-- TENANT-SCOPED (178 tables)
-- ============================================================
DROP POLICY IF EXISTS academic_advisors_tenant_iso ON public.academic_advisors;
CREATE POLICY academic_advisors_tenant_iso ON public.academic_advisors
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS activity_participants_tenant_iso ON public.activity_participants;
CREATE POLICY activity_participants_tenant_iso ON public.activity_participants
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS analytics_events_tenant_iso ON public.analytics_events;
CREATE POLICY analytics_events_tenant_iso ON public.analytics_events
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS api_keys_tenant_iso ON public.api_keys;
CREATE POLICY api_keys_tenant_iso ON public.api_keys
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS assessment_coverage_tenant_iso ON public.assessment_coverage;
CREATE POLICY assessment_coverage_tenant_iso ON public.assessment_coverage
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS assessment_types_tenant_iso ON public.assessment_types;
CREATE POLICY assessment_types_tenant_iso ON public.assessment_types
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS asset_assignments_tenant_iso ON public.asset_assignments;
CREATE POLICY asset_assignments_tenant_iso ON public.asset_assignments
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS assignment_files_tenant_iso ON public.assignment_files;
CREATE POLICY assignment_files_tenant_iso ON public.assignment_files
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS assignment_reminder_rules_tenant_iso ON public.assignment_reminder_rules;
CREATE POLICY assignment_reminder_rules_tenant_iso ON public.assignment_reminder_rules
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS assignments_tenant_iso ON public.assignments;
CREATE POLICY assignments_tenant_iso ON public.assignments
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS attendance_patterns_tenant_iso ON public.attendance_patterns;
CREATE POLICY attendance_patterns_tenant_iso ON public.attendance_patterns
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS automation_workflows_tenant_iso ON public.automation_workflows;
CREATE POLICY automation_workflows_tenant_iso ON public.automation_workflows
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS bank_account_settings_tenant_iso ON public.bank_account_settings;
CREATE POLICY bank_account_settings_tenant_iso ON public.bank_account_settings
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS bank_accounts_tenant_iso ON public.bank_accounts;
CREATE POLICY bank_accounts_tenant_iso ON public.bank_accounts
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS bank_transfer_requests_tenant_iso ON public.bank_transfer_requests;
CREATE POLICY bank_transfer_requests_tenant_iso ON public.bank_transfer_requests
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS bank_transfers_tenant_iso ON public.bank_transfers;
CREATE POLICY bank_transfers_tenant_iso ON public.bank_transfers
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS batch_operations_tenant_iso ON public.batch_operations;
CREATE POLICY batch_operations_tenant_iso ON public.batch_operations
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS bece_prep_modules_tenant_iso ON public.bece_prep_modules;
CREATE POLICY bece_prep_modules_tenant_iso ON public.bece_prep_modules
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS billing_history_tenant_iso ON public.billing_history;
CREATE POLICY billing_history_tenant_iso ON public.billing_history
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS boarding_allocations_tenant_iso ON public.boarding_allocations;
CREATE POLICY boarding_allocations_tenant_iso ON public.boarding_allocations
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS boarding_houses_tenant_iso ON public.boarding_houses;
CREATE POLICY boarding_houses_tenant_iso ON public.boarding_houses
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS book_loans_tenant_iso ON public.book_loans;
CREATE POLICY book_loans_tenant_iso ON public.book_loans
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS broadcast_message_logs_tenant_iso ON public.broadcast_message_logs;
CREATE POLICY broadcast_message_logs_tenant_iso ON public.broadcast_message_logs
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS calendar_event_attendees_tenant_iso ON public.calendar_event_attendees;
CREATE POLICY calendar_event_attendees_tenant_iso ON public.calendar_event_attendees
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS class_subject_teachers_tenant_iso ON public.class_subject_teachers;
CREATE POLICY class_subject_teachers_tenant_iso ON public.class_subject_teachers
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS clinic_visits_tenant_iso ON public.clinic_visits;
CREATE POLICY clinic_visits_tenant_iso ON public.clinic_visits
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS communication_logs_tenant_iso ON public.communication_logs;
CREATE POLICY communication_logs_tenant_iso ON public.communication_logs
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS communication_permissions_tenant_iso ON public.communication_permissions;
CREATE POLICY communication_permissions_tenant_iso ON public.communication_permissions
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS communication_recipients_tenant_iso ON public.communication_recipients;
CREATE POLICY communication_recipients_tenant_iso ON public.communication_recipients
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS communication_settings_tenant_iso ON public.communication_settings;
CREATE POLICY communication_settings_tenant_iso ON public.communication_settings
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS communications_tenant_iso ON public.communications;
CREATE POLICY communications_tenant_iso ON public.communications
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS contract_overrides_tenant_iso ON public.contract_overrides;
CREATE POLICY contract_overrides_tenant_iso ON public.contract_overrides
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS counseling_notes_tenant_iso ON public.counseling_notes;
CREATE POLICY counseling_notes_tenant_iso ON public.counseling_notes
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS country_calendar_settings_tenant_iso ON public.country_calendar_settings;
CREATE POLICY country_calendar_settings_tenant_iso ON public.country_calendar_settings
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS data_erasure_requests_tenant_iso ON public.data_erasure_requests;
CREATE POLICY data_erasure_requests_tenant_iso ON public.data_erasure_requests
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS data_export_requests_tenant_iso ON public.data_export_requests;
CREATE POLICY data_export_requests_tenant_iso ON public.data_export_requests
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS data_processing_consents_tenant_iso ON public.data_processing_consents;
CREATE POLICY data_processing_consents_tenant_iso ON public.data_processing_consents
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS disciplinary_actions_tenant_iso ON public.disciplinary_actions;
CREATE POLICY disciplinary_actions_tenant_iso ON public.disciplinary_actions
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS disciplinary_incidents_tenant_iso ON public.disciplinary_incidents;
CREATE POLICY disciplinary_incidents_tenant_iso ON public.disciplinary_incidents
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS disciplinary_records_tenant_iso ON public.disciplinary_records;
CREATE POLICY disciplinary_records_tenant_iso ON public.disciplinary_records
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS discussion_forums_tenant_iso ON public.discussion_forums;
CREATE POLICY discussion_forums_tenant_iso ON public.discussion_forums
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS document_access_logs_tenant_iso ON public.document_access_logs;
CREATE POLICY document_access_logs_tenant_iso ON public.document_access_logs
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS documents_tenant_iso ON public.documents;
CREATE POLICY documents_tenant_iso ON public.documents
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS dormitory_assignments_tenant_iso ON public.dormitory_assignments;
CREATE POLICY dormitory_assignments_tenant_iso ON public.dormitory_assignments
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS email_logs_tenant_iso ON public.email_logs;
CREATE POLICY email_logs_tenant_iso ON public.email_logs
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS email_whitelist_tenant_iso ON public.email_whitelist;
CREATE POLICY email_whitelist_tenant_iso ON public.email_whitelist
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS error_logs_tenant_iso ON public.error_logs;
CREATE POLICY error_logs_tenant_iso ON public.error_logs
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS exam_periods_tenant_iso ON public.exam_periods;
CREATE POLICY exam_periods_tenant_iso ON public.exam_periods
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS exam_prep_modules_tenant_iso ON public.exam_prep_modules;
CREATE POLICY exam_prep_modules_tenant_iso ON public.exam_prep_modules
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS exam_venue_allocations_tenant_iso ON public.exam_venue_allocations;
CREATE POLICY exam_venue_allocations_tenant_iso ON public.exam_venue_allocations
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS exam_venues_tenant_iso ON public.exam_venues;
CREATE POLICY exam_venues_tenant_iso ON public.exam_venues
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS expense_approvals_tenant_iso ON public.expense_approvals;
CREATE POLICY expense_approvals_tenant_iso ON public.expense_approvals
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS facilities_tenant_iso ON public.facilities;
CREATE POLICY facilities_tenant_iso ON public.facilities
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS fee_assignments_tenant_iso ON public.fee_assignments;
CREATE POLICY fee_assignments_tenant_iso ON public.fee_assignments
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS fee_profiles_tenant_iso ON public.fee_profiles;
CREATE POLICY fee_profiles_tenant_iso ON public.fee_profiles
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS fee_reminder_logs_tenant_iso ON public.fee_reminder_logs;
CREATE POLICY fee_reminder_logs_tenant_iso ON public.fee_reminder_logs
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS fee_reminder_rules_tenant_iso ON public.fee_reminder_rules;
CREATE POLICY fee_reminder_rules_tenant_iso ON public.fee_reminder_rules
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS food_orders_tenant_iso ON public.food_orders;
CREATE POLICY food_orders_tenant_iso ON public.food_orders
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS form_ranking_history_tenant_iso ON public.form_ranking_history;
CREATE POLICY form_ranking_history_tenant_iso ON public.form_ranking_history
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS form_streams_tenant_iso ON public.form_streams;
CREATE POLICY form_streams_tenant_iso ON public.form_streams
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS forum_posts_tenant_iso ON public.forum_posts;
CREATE POLICY forum_posts_tenant_iso ON public.forum_posts
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS fuel_logs_tenant_iso ON public.fuel_logs;
CREATE POLICY fuel_logs_tenant_iso ON public.fuel_logs
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS gate_passes_tenant_iso ON public.gate_passes;
CREATE POLICY gate_passes_tenant_iso ON public.gate_passes
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS grade_scale_settings_tenant_iso ON public.grade_scale_settings;
CREATE POLICY grade_scale_settings_tenant_iso ON public.grade_scale_settings
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS grade_trends_tenant_iso ON public.grade_trends;
CREATE POLICY grade_trends_tenant_iso ON public.grade_trends
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS grading_rubrics_tenant_iso ON public.grading_rubrics;
CREATE POLICY grading_rubrics_tenant_iso ON public.grading_rubrics
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS grading_scales_tenant_iso ON public.grading_scales;
CREATE POLICY grading_scales_tenant_iso ON public.grading_scales
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS homework_assignments_tenant_iso ON public.homework_assignments;
CREATE POLICY homework_assignments_tenant_iso ON public.homework_assignments
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS homework_submissions_tenant_iso ON public.homework_submissions;
CREATE POLICY homework_submissions_tenant_iso ON public.homework_submissions
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS households_tenant_iso ON public.households;
CREATE POLICY households_tenant_iso ON public.households
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS immunization_records_tenant_iso ON public.immunization_records;
CREATE POLICY immunization_records_tenant_iso ON public.immunization_records
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS impersonation_logs_tenant_iso ON public.impersonation_logs;
CREATE POLICY impersonation_logs_tenant_iso ON public.impersonation_logs
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS instructor_unit_assignments_tenant_iso ON public.instructor_unit_assignments;
CREATE POLICY instructor_unit_assignments_tenant_iso ON public.instructor_unit_assignments
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS integrations_tenant_iso ON public.integrations;
CREATE POLICY integrations_tenant_iso ON public.integrations
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS inventory_items_tenant_iso ON public.inventory_items;
CREATE POLICY inventory_items_tenant_iso ON public.inventory_items
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS ip_whitelist_tenant_iso ON public.ip_whitelist;
CREATE POLICY ip_whitelist_tenant_iso ON public.ip_whitelist
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS it_devices_tenant_iso ON public.it_devices;
CREATE POLICY it_devices_tenant_iso ON public.it_devices
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS it_tickets_tenant_iso ON public.it_tickets;
CREATE POLICY it_tickets_tenant_iso ON public.it_tickets
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS kitchen_inventory_tenant_iso ON public.kitchen_inventory;
CREATE POLICY kitchen_inventory_tenant_iso ON public.kitchen_inventory
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS learning_materials_tenant_iso ON public.learning_materials;
CREATE POLICY learning_materials_tenant_iso ON public.learning_materials
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS leave_balances_tenant_iso ON public.leave_balances;
CREATE POLICY leave_balances_tenant_iso ON public.leave_balances
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS library_transactions_tenant_iso ON public.library_transactions;
CREATE POLICY library_transactions_tenant_iso ON public.library_transactions
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS logbook_entries_tenant_iso ON public.logbook_entries;
CREATE POLICY logbook_entries_tenant_iso ON public.logbook_entries
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS maintenance_requests_tenant_iso ON public.maintenance_requests;
CREATE POLICY maintenance_requests_tenant_iso ON public.maintenance_requests
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS meal_plans_tenant_iso ON public.meal_plans;
CREATE POLICY meal_plans_tenant_iso ON public.meal_plans
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS mean_score_cache_tenant_iso ON public.mean_score_cache;
CREATE POLICY mean_score_cache_tenant_iso ON public.mean_score_cache
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS message_approvals_tenant_iso ON public.message_approvals;
CREATE POLICY message_approvals_tenant_iso ON public.message_approvals
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS message_channels_tenant_iso ON public.message_channels;
CREATE POLICY message_channels_tenant_iso ON public.message_channels
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS message_deliveries_tenant_iso ON public.message_deliveries;
CREATE POLICY message_deliveries_tenant_iso ON public.message_deliveries
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS message_opt_ins_tenant_iso ON public.message_opt_ins;
CREATE POLICY message_opt_ins_tenant_iso ON public.message_opt_ins
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS message_templates_tenant_iso ON public.message_templates;
CREATE POLICY message_templates_tenant_iso ON public.message_templates
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS mfa_settings_tenant_iso ON public.mfa_settings;
CREATE POLICY mfa_settings_tenant_iso ON public.mfa_settings
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS mtn_settings_tenant_iso ON public.mtn_settings;
CREATE POLICY mtn_settings_tenant_iso ON public.mtn_settings
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS offline_pack_downloads_tenant_iso ON public.offline_pack_downloads;
CREATE POLICY offline_pack_downloads_tenant_iso ON public.offline_pack_downloads
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS offline_packs_tenant_iso ON public.offline_packs;
CREATE POLICY offline_packs_tenant_iso ON public.offline_packs
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS onboarding_analytics_tenant_iso ON public.onboarding_analytics;
CREATE POLICY onboarding_analytics_tenant_iso ON public.onboarding_analytics
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS online_quizzes_tenant_iso ON public.online_quizzes;
CREATE POLICY online_quizzes_tenant_iso ON public.online_quizzes
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS organization_institutions_tenant_iso ON public.organization_institutions;
CREATE POLICY organization_institutions_tenant_iso ON public.organization_institutions
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS parent_student_links_tenant_iso ON public.parent_student_links;
CREATE POLICY parent_student_links_tenant_iso ON public.parent_student_links
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS parent_teacher_conversations_tenant_iso ON public.parent_teacher_conversations;
CREATE POLICY parent_teacher_conversations_tenant_iso ON public.parent_teacher_conversations
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS parent_verifications_tenant_iso ON public.parent_verifications;
CREATE POLICY parent_verifications_tenant_iso ON public.parent_verifications
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS patrol_rounds_tenant_iso ON public.patrol_rounds;
CREATE POLICY patrol_rounds_tenant_iso ON public.patrol_rounds
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS payment_gateway_settings_tenant_iso ON public.payment_gateway_settings;
CREATE POLICY payment_gateway_settings_tenant_iso ON public.payment_gateway_settings
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS payment_gateways_tenant_iso ON public.payment_gateways;
CREATE POLICY payment_gateways_tenant_iso ON public.payment_gateways
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS payment_transactions_tenant_iso ON public.payment_transactions;
CREATE POLICY payment_transactions_tenant_iso ON public.payment_transactions
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS pending_parent_accounts_tenant_iso ON public.pending_parent_accounts;
CREATE POLICY pending_parent_accounts_tenant_iso ON public.pending_parent_accounts
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS performance_metrics_tenant_iso ON public.performance_metrics;
CREATE POLICY performance_metrics_tenant_iso ON public.performance_metrics
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS practical_assessment_scores_tenant_iso ON public.practical_assessment_scores;
CREATE POLICY practical_assessment_scores_tenant_iso ON public.practical_assessment_scores
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS practical_assessments_tenant_iso ON public.practical_assessments;
CREATE POLICY practical_assessments_tenant_iso ON public.practical_assessments
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS program_credit_requirements_tenant_iso ON public.program_credit_requirements;
CREATE POLICY program_credit_requirements_tenant_iso ON public.program_credit_requirements
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS purchase_orders_tenant_iso ON public.purchase_orders;
CREATE POLICY purchase_orders_tenant_iso ON public.purchase_orders
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS purchase_requisitions_tenant_iso ON public.purchase_requisitions;
CREATE POLICY purchase_requisitions_tenant_iso ON public.purchase_requisitions
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS pwa_installations_tenant_iso ON public.pwa_installations;
CREATE POLICY pwa_installations_tenant_iso ON public.pwa_installations
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS rate_limit_configs_tenant_iso ON public.rate_limit_configs;
CREATE POLICY rate_limit_configs_tenant_iso ON public.rate_limit_configs
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS reconciliation_records_tenant_iso ON public.reconciliation_records;
CREATE POLICY reconciliation_records_tenant_iso ON public.reconciliation_records
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS reminder_schedule_tenant_iso ON public.reminder_schedule;
CREATE POLICY reminder_schedule_tenant_iso ON public.reminder_schedule
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS report_templates_tenant_iso ON public.report_templates;
CREATE POLICY report_templates_tenant_iso ON public.report_templates
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS resource_permissions_tenant_iso ON public.resource_permissions;
CREATE POLICY resource_permissions_tenant_iso ON public.resource_permissions
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS resource_usage_log_tenant_iso ON public.resource_usage_log;
CREATE POLICY resource_usage_log_tenant_iso ON public.resource_usage_log
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS risk_alerts_tenant_iso ON public.risk_alerts;
CREATE POLICY risk_alerts_tenant_iso ON public.risk_alerts
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS roles_tenant_iso ON public.roles;
CREATE POLICY roles_tenant_iso ON public.roles
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS rooms_tenant_iso ON public.rooms;
CREATE POLICY rooms_tenant_iso ON public.rooms
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS rubric_criteria_tenant_iso ON public.rubric_criteria;
CREATE POLICY rubric_criteria_tenant_iso ON public.rubric_criteria
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS rubric_levels_tenant_iso ON public.rubric_levels;
CREATE POLICY rubric_levels_tenant_iso ON public.rubric_levels
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS scheduled_jobs_tenant_iso ON public.scheduled_jobs;
CREATE POLICY scheduled_jobs_tenant_iso ON public.scheduled_jobs
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS scholarships_tenant_iso ON public.scholarships;
CREATE POLICY scholarships_tenant_iso ON public.scholarships
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS security_events_tenant_iso ON public.security_events;
CREATE POLICY security_events_tenant_iso ON public.security_events
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS security_incidents_tenant_iso ON public.security_incidents;
CREATE POLICY security_incidents_tenant_iso ON public.security_incidents
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS sms_logs_tenant_iso ON public.sms_logs;
CREATE POLICY sms_logs_tenant_iso ON public.sms_logs
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS sms_messages_tenant_iso ON public.sms_messages;
CREATE POLICY sms_messages_tenant_iso ON public.sms_messages
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS sms_templates_tenant_iso ON public.sms_templates;
CREATE POLICY sms_templates_tenant_iso ON public.sms_templates
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS staff_class_assignments_tenant_iso ON public.staff_class_assignments;
CREATE POLICY staff_class_assignments_tenant_iso ON public.staff_class_assignments
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS staff_performance_reviews_tenant_iso ON public.staff_performance_reviews;
CREATE POLICY staff_performance_reviews_tenant_iso ON public.staff_performance_reviews
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS store_items_tenant_iso ON public.store_items;
CREATE POLICY store_items_tenant_iso ON public.store_items
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS store_requisitions_tenant_iso ON public.store_requisitions;
CREATE POLICY store_requisitions_tenant_iso ON public.store_requisitions
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS store_transactions_tenant_iso ON public.store_transactions;
CREATE POLICY store_transactions_tenant_iso ON public.store_transactions
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS stripe_settings_tenant_iso ON public.stripe_settings;
CREATE POLICY stripe_settings_tenant_iso ON public.stripe_settings
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS student_career_interests_tenant_iso ON public.student_career_interests;
CREATE POLICY student_career_interests_tenant_iso ON public.student_career_interests
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS student_course_registrations_tenant_iso ON public.student_course_registrations;
CREATE POLICY student_course_registrations_tenant_iso ON public.student_course_registrations
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS student_exam_registrations_tenant_iso ON public.student_exam_registrations;
CREATE POLICY student_exam_registrations_tenant_iso ON public.student_exam_registrations
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS student_fees_tenant_iso ON public.student_fees;
CREATE POLICY student_fees_tenant_iso ON public.student_fees
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS student_gpa_records_tenant_iso ON public.student_gpa_records;
CREATE POLICY student_gpa_records_tenant_iso ON public.student_gpa_records
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS student_pathway_selections_tenant_iso ON public.student_pathway_selections;
CREATE POLICY student_pathway_selections_tenant_iso ON public.student_pathway_selections
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS student_prefects_tenant_iso ON public.student_prefects;
CREATE POLICY student_prefects_tenant_iso ON public.student_prefects
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS student_report_cards_tenant_iso ON public.student_report_cards;
CREATE POLICY student_report_cards_tenant_iso ON public.student_report_cards
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS student_risk_scores_tenant_iso ON public.student_risk_scores;
CREATE POLICY student_risk_scores_tenant_iso ON public.student_risk_scores
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS student_transport_tenant_iso ON public.student_transport;
CREATE POLICY student_transport_tenant_iso ON public.student_transport
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS student_welfare_records_tenant_iso ON public.student_welfare_records;
CREATE POLICY student_welfare_records_tenant_iso ON public.student_welfare_records
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS subject_pathways_tenant_iso ON public.subject_pathways;
CREATE POLICY subject_pathways_tenant_iso ON public.subject_pathways
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS submission_files_tenant_iso ON public.submission_files;
CREATE POLICY submission_files_tenant_iso ON public.submission_files
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS submission_rubric_scores_tenant_iso ON public.submission_rubric_scores;
CREATE POLICY submission_rubric_scores_tenant_iso ON public.submission_rubric_scores
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS subscription_invoices_tenant_iso ON public.subscription_invoices;
CREATE POLICY subscription_invoices_tenant_iso ON public.subscription_invoices
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS subscription_payments_tenant_iso ON public.subscription_payments;
CREATE POLICY subscription_payments_tenant_iso ON public.subscription_payments
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS supervisor_evaluations_tenant_iso ON public.supervisor_evaluations;
CREATE POLICY supervisor_evaluations_tenant_iso ON public.supervisor_evaluations
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS suppliers_tenant_iso ON public.suppliers;
CREATE POLICY suppliers_tenant_iso ON public.suppliers
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS support_tickets_tenant_iso ON public.support_tickets;
CREATE POLICY support_tickets_tenant_iso ON public.support_tickets
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS tenant_config_tenant_iso ON public.tenant_config;
CREATE POLICY tenant_config_tenant_iso ON public.tenant_config
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS tenant_feature_flags_tenant_iso ON public.tenant_feature_flags;
CREATE POLICY tenant_feature_flags_tenant_iso ON public.tenant_feature_flags
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS tenant_feature_overrides_tenant_iso ON public.tenant_feature_overrides;
CREATE POLICY tenant_feature_overrides_tenant_iso ON public.tenant_feature_overrides
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS tenant_plans_tenant_iso ON public.tenant_plans;
CREATE POLICY tenant_plans_tenant_iso ON public.tenant_plans
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS tenant_security_settings_tenant_iso ON public.tenant_security_settings;
CREATE POLICY tenant_security_settings_tenant_iso ON public.tenant_security_settings
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS term_grade_summaries_tenant_iso ON public.term_grade_summaries;
CREATE POLICY term_grade_summaries_tenant_iso ON public.term_grade_summaries
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS tertiary_exam_invigilators_tenant_iso ON public.tertiary_exam_invigilators;
CREATE POLICY tertiary_exam_invigilators_tenant_iso ON public.tertiary_exam_invigilators
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS tertiary_exam_timetable_tenant_iso ON public.tertiary_exam_timetable;
CREATE POLICY tertiary_exam_timetable_tenant_iso ON public.tertiary_exam_timetable
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS timetable_slots_tenant_iso ON public.timetable_slots;
CREATE POLICY timetable_slots_tenant_iso ON public.timetable_slots
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS transcripts_tenant_iso ON public.transcripts;
CREATE POLICY transcripts_tenant_iso ON public.transcripts
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS translations_tenant_iso ON public.translations;
CREATE POLICY translations_tenant_iso ON public.translations
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS transport_stops_tenant_iso ON public.transport_stops;
CREATE POLICY transport_stops_tenant_iso ON public.transport_stops
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS transport_trips_tenant_iso ON public.transport_trips;
CREATE POLICY transport_trips_tenant_iso ON public.transport_trips
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS usage_snapshots_daily_tenant_iso ON public.usage_snapshots_daily;
CREATE POLICY usage_snapshots_daily_tenant_iso ON public.usage_snapshots_daily
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS user_identity_tenant_iso ON public.user_identity;
CREATE POLICY user_identity_tenant_iso ON public.user_identity
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS user_security_settings_tenant_iso ON public.user_security_settings;
CREATE POLICY user_security_settings_tenant_iso ON public.user_security_settings
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS users_tenant_iso ON public.users;
CREATE POLICY users_tenant_iso ON public.users
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS visitor_logs_tenant_iso ON public.visitor_logs;
CREATE POLICY visitor_logs_tenant_iso ON public.visitor_logs
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS webhook_deliveries_tenant_iso ON public.webhook_deliveries;
CREATE POLICY webhook_deliveries_tenant_iso ON public.webhook_deliveries
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS webhook_endpoints_tenant_iso ON public.webhook_endpoints;
CREATE POLICY webhook_endpoints_tenant_iso ON public.webhook_endpoints
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS workflow_executions_tenant_iso ON public.workflow_executions;
CREATE POLICY workflow_executions_tenant_iso ON public.workflow_executions
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());
DROP POLICY IF EXISTS workshop_equipment_tenant_iso ON public.workshop_equipment;
CREATE POLICY workshop_equipment_tenant_iso ON public.workshop_equipment
  FOR ALL
  USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin())
  WITH CHECK (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin());

-- ============================================================
-- PLATFORM GLOBAL — policy_templates
-- Shared template definitions; any authenticated user may read,
-- only platform admins may write.
-- ============================================================
DROP POLICY IF EXISTS policy_templates_read ON public.policy_templates;
CREATE POLICY policy_templates_read ON public.policy_templates
  FOR SELECT USING (true);

DROP POLICY IF EXISTS policy_templates_admin_write ON public.policy_templates
  ;
CREATE POLICY policy_templates_admin_write ON public.policy_templates
  FOR ALL
  USING (public.is_platform_admin())
  WITH CHECK (public.is_platform_admin());

COMMIT;
