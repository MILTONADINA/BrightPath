-- ============================================================================
-- Migration: Add missing updated_at columns to all models identified in schema audit
-- Date: 2026-04-03
-- Purpose: 67 public-schema models in the Prisma schema lack an updated_at column.
--          This migration adds the column and an auto-update trigger to each.
--          All statements are idempotent (IF NOT EXISTS / IF EXISTS).
-- ============================================================================

-- Ensure the shared trigger function exists
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = CURRENT_TIMESTAMP;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- ---------------------------------------------------------------------------
-- Add updated_at column to each table
-- ---------------------------------------------------------------------------

ALTER TABLE public.academic_departments ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE public.academic_programs ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE public.activity_assessments ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE public.ai_settings ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE public.alumni_event_registrations ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE public.attachment_placements ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE public.audit_logs ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE public.backup_codes ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE public.broadcast_logs ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE public.career_assessments ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE public.career_exploration_activities ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE public.class_sections ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE public.class_subjects ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE public.club_memberships ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE public.conversation_participants ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE public.conversations ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE public.country_presets ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE public.course_sections ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE public.credit_note_applications ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE public.department_delegations ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE public.exam_seating ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE public.feeding_logs ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE public.house_points ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE public.industry_partners ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE public.invigilator_assignments ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE public.jss_practical_assessments ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE public.jss_practical_scores ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE public.kcpe_prep_modules ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE public.kcpe_student_progress ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE public.login_attempts ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE public.message_recipients ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE public.messages ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE public.nap_logs ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE public.notifications ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE public.onboarding_state ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE public.org_users ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE public.organizations ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE public.parental_consents ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE public.payment_history ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE public.plan_catalog ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE public.plan_definitions ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE public.plan_templates ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE public.prefect_board ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE public.prefect_duty_roster ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE public.principal_transfer_requests ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE public.program_courses ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP;
-- public_users may not exist as a standalone table (Prisma view mapping)
DO $$ BEGIN
  ALTER TABLE public.public_users ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP;
EXCEPTION WHEN undefined_table THEN NULL;
END $$;
ALTER TABLE public.reading_levels ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE public.route_stops ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE public.schools ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE public.security_audit_events ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE public.security_audit_log ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE public.sports_team_members ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE public.staff_departments ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE public.student_house_assignments ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE public.tenant_settings ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE public.tenants ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE public.thesis_submissions ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE public.toilet_training_logs ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE public.trade_departments ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE public.transcript_requests ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE public.trusted_devices ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE public.university_courses ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE public.user_invitations ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE public.user_mfa ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE public.user_sessions ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE public.verification_codes ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP;

-- ---------------------------------------------------------------------------
-- Create BEFORE UPDATE triggers for each table
-- ---------------------------------------------------------------------------

DROP TRIGGER IF EXISTS set_academic_departments_updated_at ON public.academic_departments;
CREATE TRIGGER set_academic_departments_updated_at
  BEFORE UPDATE ON public.academic_departments
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS set_academic_programs_updated_at ON public.academic_programs;
CREATE TRIGGER set_academic_programs_updated_at
  BEFORE UPDATE ON public.academic_programs
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS set_activity_assessments_updated_at ON public.activity_assessments;
CREATE TRIGGER set_activity_assessments_updated_at
  BEFORE UPDATE ON public.activity_assessments
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS set_ai_settings_updated_at ON public.ai_settings;
CREATE TRIGGER set_ai_settings_updated_at
  BEFORE UPDATE ON public.ai_settings
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS set_alumni_event_registrations_updated_at ON public.alumni_event_registrations;
CREATE TRIGGER set_alumni_event_registrations_updated_at
  BEFORE UPDATE ON public.alumni_event_registrations
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS set_attachment_placements_updated_at ON public.attachment_placements;
CREATE TRIGGER set_attachment_placements_updated_at
  BEFORE UPDATE ON public.attachment_placements
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS set_audit_logs_updated_at ON public.audit_logs;
CREATE TRIGGER set_audit_logs_updated_at
  BEFORE UPDATE ON public.audit_logs
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS set_backup_codes_updated_at ON public.backup_codes;
CREATE TRIGGER set_backup_codes_updated_at
  BEFORE UPDATE ON public.backup_codes
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS set_broadcast_logs_updated_at ON public.broadcast_logs;
CREATE TRIGGER set_broadcast_logs_updated_at
  BEFORE UPDATE ON public.broadcast_logs
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS set_career_assessments_updated_at ON public.career_assessments;
CREATE TRIGGER set_career_assessments_updated_at
  BEFORE UPDATE ON public.career_assessments
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS set_career_exploration_activities_updated_at ON public.career_exploration_activities;
CREATE TRIGGER set_career_exploration_activities_updated_at
  BEFORE UPDATE ON public.career_exploration_activities
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS set_class_sections_updated_at ON public.class_sections;
CREATE TRIGGER set_class_sections_updated_at
  BEFORE UPDATE ON public.class_sections
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS set_class_subjects_updated_at ON public.class_subjects;
CREATE TRIGGER set_class_subjects_updated_at
  BEFORE UPDATE ON public.class_subjects
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS set_club_memberships_updated_at ON public.club_memberships;
CREATE TRIGGER set_club_memberships_updated_at
  BEFORE UPDATE ON public.club_memberships
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS set_conversation_participants_updated_at ON public.conversation_participants;
CREATE TRIGGER set_conversation_participants_updated_at
  BEFORE UPDATE ON public.conversation_participants
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS set_conversations_updated_at ON public.conversations;
CREATE TRIGGER set_conversations_updated_at
  BEFORE UPDATE ON public.conversations
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS set_country_presets_updated_at ON public.country_presets;
CREATE TRIGGER set_country_presets_updated_at
  BEFORE UPDATE ON public.country_presets
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS set_course_sections_updated_at ON public.course_sections;
CREATE TRIGGER set_course_sections_updated_at
  BEFORE UPDATE ON public.course_sections
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS set_credit_note_applications_updated_at ON public.credit_note_applications;
CREATE TRIGGER set_credit_note_applications_updated_at
  BEFORE UPDATE ON public.credit_note_applications
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS set_department_delegations_updated_at ON public.department_delegations;
CREATE TRIGGER set_department_delegations_updated_at
  BEFORE UPDATE ON public.department_delegations
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS set_exam_seating_updated_at ON public.exam_seating;
CREATE TRIGGER set_exam_seating_updated_at
  BEFORE UPDATE ON public.exam_seating
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS set_feeding_logs_updated_at ON public.feeding_logs;
CREATE TRIGGER set_feeding_logs_updated_at
  BEFORE UPDATE ON public.feeding_logs
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS set_house_points_updated_at ON public.house_points;
CREATE TRIGGER set_house_points_updated_at
  BEFORE UPDATE ON public.house_points
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS set_industry_partners_updated_at ON public.industry_partners;
CREATE TRIGGER set_industry_partners_updated_at
  BEFORE UPDATE ON public.industry_partners
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS set_invigilator_assignments_updated_at ON public.invigilator_assignments;
CREATE TRIGGER set_invigilator_assignments_updated_at
  BEFORE UPDATE ON public.invigilator_assignments
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS set_jss_practical_assessments_updated_at ON public.jss_practical_assessments;
CREATE TRIGGER set_jss_practical_assessments_updated_at
  BEFORE UPDATE ON public.jss_practical_assessments
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS set_jss_practical_scores_updated_at ON public.jss_practical_scores;
CREATE TRIGGER set_jss_practical_scores_updated_at
  BEFORE UPDATE ON public.jss_practical_scores
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS set_kcpe_prep_modules_updated_at ON public.kcpe_prep_modules;
CREATE TRIGGER set_kcpe_prep_modules_updated_at
  BEFORE UPDATE ON public.kcpe_prep_modules
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS set_kcpe_student_progress_updated_at ON public.kcpe_student_progress;
CREATE TRIGGER set_kcpe_student_progress_updated_at
  BEFORE UPDATE ON public.kcpe_student_progress
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS set_login_attempts_updated_at ON public.login_attempts;
CREATE TRIGGER set_login_attempts_updated_at
  BEFORE UPDATE ON public.login_attempts
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS set_message_recipients_updated_at ON public.message_recipients;
CREATE TRIGGER set_message_recipients_updated_at
  BEFORE UPDATE ON public.message_recipients
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS set_messages_updated_at ON public.messages;
CREATE TRIGGER set_messages_updated_at
  BEFORE UPDATE ON public.messages
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS set_nap_logs_updated_at ON public.nap_logs;
CREATE TRIGGER set_nap_logs_updated_at
  BEFORE UPDATE ON public.nap_logs
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS set_notifications_updated_at ON public.notifications;
CREATE TRIGGER set_notifications_updated_at
  BEFORE UPDATE ON public.notifications
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS set_onboarding_state_updated_at ON public.onboarding_state;
CREATE TRIGGER set_onboarding_state_updated_at
  BEFORE UPDATE ON public.onboarding_state
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS set_org_users_updated_at ON public.org_users;
CREATE TRIGGER set_org_users_updated_at
  BEFORE UPDATE ON public.org_users
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS set_organizations_updated_at ON public.organizations;
CREATE TRIGGER set_organizations_updated_at
  BEFORE UPDATE ON public.organizations
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS set_parental_consents_updated_at ON public.parental_consents;
CREATE TRIGGER set_parental_consents_updated_at
  BEFORE UPDATE ON public.parental_consents
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS set_payment_history_updated_at ON public.payment_history;
CREATE TRIGGER set_payment_history_updated_at
  BEFORE UPDATE ON public.payment_history
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS set_plan_catalog_updated_at ON public.plan_catalog;
CREATE TRIGGER set_plan_catalog_updated_at
  BEFORE UPDATE ON public.plan_catalog
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS set_plan_definitions_updated_at ON public.plan_definitions;
CREATE TRIGGER set_plan_definitions_updated_at
  BEFORE UPDATE ON public.plan_definitions
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS set_plan_templates_updated_at ON public.plan_templates;
CREATE TRIGGER set_plan_templates_updated_at
  BEFORE UPDATE ON public.plan_templates
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS set_prefect_board_updated_at ON public.prefect_board;
CREATE TRIGGER set_prefect_board_updated_at
  BEFORE UPDATE ON public.prefect_board
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS set_prefect_duty_roster_updated_at ON public.prefect_duty_roster;
CREATE TRIGGER set_prefect_duty_roster_updated_at
  BEFORE UPDATE ON public.prefect_duty_roster
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS set_principal_transfer_requests_updated_at ON public.principal_transfer_requests;
CREATE TRIGGER set_principal_transfer_requests_updated_at
  BEFORE UPDATE ON public.principal_transfer_requests
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS set_program_courses_updated_at ON public.program_courses;
CREATE TRIGGER set_program_courses_updated_at
  BEFORE UPDATE ON public.program_courses
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DO $$ BEGIN
  DROP TRIGGER IF EXISTS set_public_users_updated_at ON public.public_users;
  CREATE TRIGGER set_public_users_updated_at
    BEFORE UPDATE ON public.public_users
    FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
EXCEPTION WHEN undefined_table THEN NULL;
END $$;

DROP TRIGGER IF EXISTS set_reading_levels_updated_at ON public.reading_levels;
CREATE TRIGGER set_reading_levels_updated_at
  BEFORE UPDATE ON public.reading_levels
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS set_route_stops_updated_at ON public.route_stops;
CREATE TRIGGER set_route_stops_updated_at
  BEFORE UPDATE ON public.route_stops
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS set_schools_updated_at ON public.schools;
CREATE TRIGGER set_schools_updated_at
  BEFORE UPDATE ON public.schools
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS set_security_audit_events_updated_at ON public.security_audit_events;
CREATE TRIGGER set_security_audit_events_updated_at
  BEFORE UPDATE ON public.security_audit_events
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS set_security_audit_log_updated_at ON public.security_audit_log;
CREATE TRIGGER set_security_audit_log_updated_at
  BEFORE UPDATE ON public.security_audit_log
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS set_sports_team_members_updated_at ON public.sports_team_members;
CREATE TRIGGER set_sports_team_members_updated_at
  BEFORE UPDATE ON public.sports_team_members
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS set_staff_departments_updated_at ON public.staff_departments;
CREATE TRIGGER set_staff_departments_updated_at
  BEFORE UPDATE ON public.staff_departments
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS set_student_house_assignments_updated_at ON public.student_house_assignments;
CREATE TRIGGER set_student_house_assignments_updated_at
  BEFORE UPDATE ON public.student_house_assignments
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS set_tenant_settings_updated_at ON public.tenant_settings;
CREATE TRIGGER set_tenant_settings_updated_at
  BEFORE UPDATE ON public.tenant_settings
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS set_tenants_updated_at ON public.tenants;
CREATE TRIGGER set_tenants_updated_at
  BEFORE UPDATE ON public.tenants
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS set_thesis_submissions_updated_at ON public.thesis_submissions;
CREATE TRIGGER set_thesis_submissions_updated_at
  BEFORE UPDATE ON public.thesis_submissions
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS set_toilet_training_logs_updated_at ON public.toilet_training_logs;
CREATE TRIGGER set_toilet_training_logs_updated_at
  BEFORE UPDATE ON public.toilet_training_logs
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS set_trade_departments_updated_at ON public.trade_departments;
CREATE TRIGGER set_trade_departments_updated_at
  BEFORE UPDATE ON public.trade_departments
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS set_transcript_requests_updated_at ON public.transcript_requests;
CREATE TRIGGER set_transcript_requests_updated_at
  BEFORE UPDATE ON public.transcript_requests
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS set_trusted_devices_updated_at ON public.trusted_devices;
CREATE TRIGGER set_trusted_devices_updated_at
  BEFORE UPDATE ON public.trusted_devices
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS set_university_courses_updated_at ON public.university_courses;
CREATE TRIGGER set_university_courses_updated_at
  BEFORE UPDATE ON public.university_courses
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS set_user_invitations_updated_at ON public.user_invitations;
CREATE TRIGGER set_user_invitations_updated_at
  BEFORE UPDATE ON public.user_invitations
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS set_user_mfa_updated_at ON public.user_mfa;
CREATE TRIGGER set_user_mfa_updated_at
  BEFORE UPDATE ON public.user_mfa
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS set_user_sessions_updated_at ON public.user_sessions;
CREATE TRIGGER set_user_sessions_updated_at
  BEFORE UPDATE ON public.user_sessions
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS set_verification_codes_updated_at ON public.verification_codes;
CREATE TRIGGER set_verification_codes_updated_at
  BEFORE UPDATE ON public.verification_codes
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
