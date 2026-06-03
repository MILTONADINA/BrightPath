-- Migration: Add missing tenant_id indexes
-- Loop 3 — Dimension C: Multi-Tenant Isolation
-- 30 models have tenant_id but no index on it, causing full table scans on tenant-scoped queries

-- Idempotent: CREATE INDEX IF NOT EXISTS

CREATE INDEX IF NOT EXISTS idx_alumni_employment_tenant_id ON alumni_employment(tenant_id);
CREATE INDEX IF NOT EXISTS idx_alumni_event_registrations_tenant_id ON alumni_event_registrations(tenant_id);
CREATE INDEX IF NOT EXISTS idx_career_assessments_tenant_id ON career_assessments(tenant_id);
CREATE INDEX IF NOT EXISTS idx_child_milestone_progress_tenant_id ON child_milestone_progress(tenant_id);
CREATE INDEX IF NOT EXISTS idx_club_memberships_tenant_id ON club_memberships(tenant_id);
CREATE INDEX IF NOT EXISTS idx_competency_units_tenant_id ON competency_units(tenant_id);
CREATE INDEX IF NOT EXISTS idx_conversation_messages_tenant_id ON conversation_messages(tenant_id);
CREATE INDEX IF NOT EXISTS idx_conversation_participants_tenant_id ON conversation_participants(tenant_id);
CREATE INDEX IF NOT EXISTS idx_course_enrollments_tenant_id ON course_enrollments(tenant_id);
CREATE INDEX IF NOT EXISTS idx_daily_activity_reports_tenant_id ON daily_activity_reports(tenant_id);
CREATE INDEX IF NOT EXISTS idx_department_delegations_tenant_id ON department_delegations(tenant_id);
CREATE INDEX IF NOT EXISTS idx_feeding_logs_tenant_id ON feeding_logs(tenant_id);
CREATE INDEX IF NOT EXISTS idx_hod_assignments_tenant_id ON hod_assignments(tenant_id);
CREATE INDEX IF NOT EXISTS idx_integration_settings_tenant_id ON integration_settings(tenant_id);
CREATE INDEX IF NOT EXISTS idx_lab_maintenance_tenant_id ON lab_maintenance(tenant_id);
CREATE INDEX IF NOT EXISTS idx_message_recipients_tenant_id ON message_recipients(tenant_id);
CREATE INDEX IF NOT EXISTS idx_mpesa_settings_tenant_id ON mpesa_settings(tenant_id);
CREATE INDEX IF NOT EXISTS idx_nap_logs_tenant_id ON nap_logs(tenant_id);
CREATE INDEX IF NOT EXISTS idx_notification_preferences_tenant_id ON notification_preferences(tenant_id);
CREATE INDEX IF NOT EXISTS idx_parental_consents_tenant_id ON parental_consents(tenant_id);
CREATE INDEX IF NOT EXISTS idx_payment_history_tenant_id ON payment_history(tenant_id);
CREATE INDEX IF NOT EXISTS idx_principal_transfer_requests_tenant_id ON principal_transfer_requests(tenant_id);
CREATE INDEX IF NOT EXISTS idx_sms_settings_tenant_id ON sms_settings(tenant_id);
CREATE INDEX IF NOT EXISTS idx_staff_departments_tenant_id ON staff_departments(tenant_id);
CREATE INDEX IF NOT EXISTS idx_student_course_enrollments_tenant_id ON student_course_enrollments(tenant_id);
CREATE INDEX IF NOT EXISTS idx_student_program_enrollments_tenant_id ON student_program_enrollments(tenant_id);
CREATE INDEX IF NOT EXISTS idx_student_subject_combinations_tenant_id ON student_subject_combinations(tenant_id);
CREATE INDEX IF NOT EXISTS idx_tenant_settings_tenant_id ON tenant_settings(tenant_id);
CREATE INDEX IF NOT EXISTS idx_tenant_subscription_tenant_id ON tenant_subscription(tenant_id);
CREATE INDEX IF NOT EXISTS idx_toilet_training_logs_tenant_id ON toilet_training_logs(tenant_id);
CREATE INDEX IF NOT EXISTS idx_transcript_requests_tenant_id ON transcript_requests(tenant_id);
CREATE INDEX IF NOT EXISTS idx_user_invitations_tenant_id ON user_invitations(tenant_id);
CREATE INDEX IF NOT EXISTS idx_user_sessions_tenant_id ON user_sessions(tenant_id);
CREATE INDEX IF NOT EXISTS idx_whatsapp_settings_tenant_id ON whatsapp_settings(tenant_id);
