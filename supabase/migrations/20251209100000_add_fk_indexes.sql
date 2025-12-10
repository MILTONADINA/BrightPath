-- Migration: Add covering indexes for unindexed foreign keys
-- Purpose: Improve query performance for JOINs and cascade operations
-- Generated: 2024-12-09
-- Supabase Advisor: unindexed_foreign_keys remediation

-- ============================================================================
-- ASSIGNMENT MODULE
-- ============================================================================
CREATE INDEX IF NOT EXISTS idx_assignment_files_uploaded_by ON public.assignment_files(uploaded_by);
CREATE INDEX IF NOT EXISTS idx_assignment_reminder_rules_tenant_id ON public.assignment_reminder_rules(tenant_id);
CREATE INDEX IF NOT EXISTS idx_assignment_reminders_sent_recipient_id ON public.assignment_reminders_sent(recipient_id);
CREATE INDEX IF NOT EXISTS idx_assignment_reminders_sent_tenant_id ON public.assignment_reminders_sent(tenant_id);
CREATE INDEX IF NOT EXISTS idx_assignment_submissions_graded_by ON public.assignment_submissions(graded_by);
CREATE INDEX IF NOT EXISTS idx_assignment_submissions_previous ON public.assignment_submissions(previous_submission_id);
CREATE INDEX IF NOT EXISTS idx_assignments_rubric_id ON public.assignments(rubric_id);

-- ============================================================================
-- CONSENT & AUDIT
-- ============================================================================
CREATE INDEX IF NOT EXISTS idx_consent_audit_log_changed_by ON public.consent_audit_log(changed_by);
CREATE INDEX IF NOT EXISTS idx_consent_audit_log_tenant_id ON public.consent_audit_log(tenant_id);

-- ============================================================================
-- CONVERSATIONS & MESSAGING
-- ============================================================================
CREATE INDEX IF NOT EXISTS idx_conversation_messages_sender_id ON public.conversation_messages(sender_id);
CREATE INDEX IF NOT EXISTS idx_conversation_messages_tenant_id ON public.conversation_messages(tenant_id);

-- ============================================================================
-- COURSE MATERIALS
-- ============================================================================
CREATE INDEX IF NOT EXISTS idx_course_materials_subject_id ON public.course_materials(subject_id);

-- ============================================================================
-- PREDICTIVE ANALYTICS
-- ============================================================================
CREATE INDEX IF NOT EXISTS idx_early_warning_indicators_tenant_id ON public.early_warning_indicators(tenant_id);

-- ============================================================================
-- EXPENSES
-- ============================================================================
CREATE INDEX IF NOT EXISTS idx_expense_approvals_approved_by ON public.expense_approvals(approved_by);
CREATE INDEX IF NOT EXISTS idx_expense_approvals_requested_by ON public.expense_approvals(requested_by);

-- ============================================================================
-- FEE REMINDERS
-- ============================================================================
CREATE INDEX IF NOT EXISTS idx_fee_reminder_logs_invoice_id ON public.fee_reminder_logs(invoice_id);
CREATE INDEX IF NOT EXISTS idx_fee_reminder_logs_recipient_user_id ON public.fee_reminder_logs(recipient_user_id);
CREATE INDEX IF NOT EXISTS idx_fee_reminder_logs_student_id ON public.fee_reminder_logs(student_id);
CREATE INDEX IF NOT EXISTS idx_fee_reminder_rules_template_id ON public.fee_reminder_rules(template_id);

-- ============================================================================
-- GRADES & TRENDS
-- ============================================================================
CREATE INDEX IF NOT EXISTS idx_grade_trends_subject_id ON public.grade_trends(subject_id);
CREATE INDEX IF NOT EXISTS idx_grade_trends_term_id ON public.grade_trends(term_id);
CREATE INDEX IF NOT EXISTS idx_grading_rubrics_created_by ON public.grading_rubrics(created_by);

-- ============================================================================
-- IMPERSONATION & IMPORT
-- ============================================================================
CREATE INDEX IF NOT EXISTS idx_impersonation_logs_tenant_id ON public.impersonation_logs(tenant_id);
CREATE INDEX IF NOT EXISTS idx_import_locks_locked_by ON public.import_locks(locked_by);
CREATE INDEX IF NOT EXISTS idx_import_logs_user_id ON public.import_logs(user_id);

-- ============================================================================
-- INVITATIONS
-- ============================================================================
CREATE INDEX IF NOT EXISTS idx_invitations_accepted_by ON public.invitations(accepted_by);
CREATE INDEX IF NOT EXISTS idx_invitations_invited_by ON public.invitations(invited_by);

-- ============================================================================
-- LEAVE REQUESTS
-- ============================================================================
CREATE INDEX IF NOT EXISTS idx_leave_requests_approved_by ON public.leave_requests(approved_by);

-- ============================================================================
-- MATERIALS
-- ============================================================================
CREATE INDEX IF NOT EXISTS idx_materials_created_by ON public.materials(created_by);

-- ============================================================================
-- NOTIFICATIONS
-- ============================================================================
CREATE INDEX IF NOT EXISTS idx_notifications_tenant_id ON public.notifications(tenant_id);

-- ============================================================================
-- PARENT-TEACHER CONVERSATIONS
-- ============================================================================
CREATE INDEX IF NOT EXISTS idx_parent_teacher_conversations_student_id ON public.parent_teacher_conversations(student_id);
CREATE INDEX IF NOT EXISTS idx_parent_teacher_conversations_subject_id ON public.parent_teacher_conversations(subject_id);
CREATE INDEX IF NOT EXISTS idx_parent_teacher_conversations_tenant_id ON public.parent_teacher_conversations(tenant_id);

-- ============================================================================
-- PARENTAL CONSENTS
-- ============================================================================
CREATE INDEX IF NOT EXISTS idx_parental_consents_tenant_id ON public.parental_consents(tenant_id);

-- ============================================================================
-- PAYMENT PLANS
-- ============================================================================
CREATE INDEX IF NOT EXISTS idx_payment_plans_invoice_id ON public.payment_plans(invoice_id);

-- ============================================================================
-- PLATFORM SETTINGS
-- ============================================================================
CREATE INDEX IF NOT EXISTS idx_platform_settings_updated_by ON public.platform_settings(updated_by);

-- ============================================================================
-- POLICY TEMPLATES
-- ============================================================================
CREATE INDEX IF NOT EXISTS idx_policy_template_distributions_distributed_by ON public.policy_template_distributions(distributed_by);
CREATE INDEX IF NOT EXISTS idx_policy_templates_created_by ON public.policy_templates(created_by);

-- ============================================================================
-- PROGRAM REQUIREMENTS
-- ============================================================================
CREATE INDEX IF NOT EXISTS idx_program_credit_requirements_tenant_id ON public.program_credit_requirements(tenant_id);

-- ============================================================================
-- REPORTS
-- ============================================================================
CREATE INDEX IF NOT EXISTS idx_report_templates_created_by ON public.report_templates(created_by);

-- ============================================================================
-- RESOURCES
-- ============================================================================
CREATE INDEX IF NOT EXISTS idx_resource_permissions_granted_by ON public.resource_permissions(granted_by);
CREATE INDEX IF NOT EXISTS idx_resource_usage_log_tenant_id ON public.resource_usage_log(tenant_id);

-- ============================================================================
-- RISK MANAGEMENT
-- ============================================================================
CREATE INDEX IF NOT EXISTS idx_risk_alerts_acknowledged_by ON public.risk_alerts(acknowledged_by);
CREATE INDEX IF NOT EXISTS idx_risk_alerts_resolved_by ON public.risk_alerts(resolved_by);
CREATE INDEX IF NOT EXISTS idx_risk_alerts_risk_score_id ON public.risk_alerts(risk_score_id);
CREATE INDEX IF NOT EXISTS idx_risk_prediction_history_tenant_id ON public.risk_prediction_history(tenant_id);

-- ============================================================================
-- ROLES
-- ============================================================================
CREATE INDEX IF NOT EXISTS idx_role_assignment_audit_performed_by ON public.role_assignment_audit(performed_by);
CREATE INDEX IF NOT EXISTS idx_role_context_department_id ON public.role_context(department_id);
CREATE INDEX IF NOT EXISTS idx_role_context_reports_to ON public.role_context(reports_to);

-- ============================================================================
-- TRANSPORT
-- ============================================================================
CREATE INDEX IF NOT EXISTS idx_route_stops_tenant_id ON public.route_stops(tenant_id);

-- ============================================================================
-- RUBRICS
-- ============================================================================
CREATE INDEX IF NOT EXISTS idx_rubric_criteria_tenant_id ON public.rubric_criteria(tenant_id);
CREATE INDEX IF NOT EXISTS idx_rubric_levels_tenant_id ON public.rubric_levels(tenant_id);

-- ============================================================================
-- SCHEDULES
-- ============================================================================
CREATE INDEX IF NOT EXISTS idx_schedule_slots_course_id ON public.schedule_slots(course_id);

-- ============================================================================
-- SEASONAL RISK
-- ============================================================================
CREATE INDEX IF NOT EXISTS idx_seasonal_risk_factors_tenant_id ON public.seasonal_risk_factors(tenant_id);

-- ============================================================================
-- STUDENT ENROLLMENTS
-- ============================================================================
CREATE INDEX IF NOT EXISTS idx_student_course_enrollments_academic_year_id ON public.student_course_enrollments(academic_year_id);
CREATE INDEX IF NOT EXISTS idx_student_course_enrollments_course_id ON public.student_course_enrollments(course_id);
CREATE INDEX IF NOT EXISTS idx_student_course_enrollments_tenant_id ON public.student_course_enrollments(tenant_id);

-- ============================================================================
-- STUDENT GPA
-- ============================================================================
CREATE INDEX IF NOT EXISTS idx_student_gpa_records_academic_year_id ON public.student_gpa_records(academic_year_id);
CREATE INDEX IF NOT EXISTS idx_student_gpa_records_tenant_id ON public.student_gpa_records(tenant_id);
CREATE INDEX IF NOT EXISTS idx_student_gpa_records_term_id ON public.student_gpa_records(term_id);

-- ============================================================================
-- STUDENT INTERVENTIONS
-- ============================================================================
CREATE INDEX IF NOT EXISTS idx_student_interventions_assigned_to ON public.student_interventions(assigned_to);
CREATE INDEX IF NOT EXISTS idx_student_interventions_risk_alert_id ON public.student_interventions(risk_alert_id);
CREATE INDEX IF NOT EXISTS idx_student_interventions_tenant_id ON public.student_interventions(tenant_id);

-- ============================================================================
-- STUDENT RISK SCORES
-- ============================================================================
CREATE INDEX IF NOT EXISTS idx_student_risk_scores_academic_year_id ON public.student_risk_scores(academic_year_id);
CREATE INDEX IF NOT EXISTS idx_student_risk_scores_term_id ON public.student_risk_scores(term_id);

-- ============================================================================
-- STUDENT SUBJECT ENROLLMENT
-- ============================================================================
CREATE INDEX IF NOT EXISTS idx_student_subject_enrollment_changed_by ON public.student_subject_enrollment(changed_by);
CREATE INDEX IF NOT EXISTS idx_student_subject_enrollment_optional_group_id ON public.student_subject_enrollment(optional_group_id);
CREATE INDEX IF NOT EXISTS idx_student_subject_enrollment_subject_catalog_id ON public.student_subject_enrollment(subject_catalog_id);

-- ============================================================================
-- STUDENT TRANSPORT
-- ============================================================================
CREATE INDEX IF NOT EXISTS idx_student_transport_dropoff_stop_id ON public.student_transport(dropoff_stop_id);
CREATE INDEX IF NOT EXISTS idx_student_transport_pickup_stop_id ON public.student_transport(pickup_stop_id);
CREATE INDEX IF NOT EXISTS idx_student_transport_tenant_id ON public.student_transport(tenant_id);

-- ============================================================================
-- SUBJECT CATALOG
-- ============================================================================
CREATE INDEX IF NOT EXISTS idx_subject_catalog_optional_group_id ON public.subject_catalog(optional_group_id);
CREATE INDEX IF NOT EXISTS idx_subject_catalog_department_id ON public.subject_catalog(department_id);

-- ============================================================================
-- SUBMISSIONS
-- ============================================================================
CREATE INDEX IF NOT EXISTS idx_submission_files_uploaded_by ON public.submission_files(uploaded_by);
CREATE INDEX IF NOT EXISTS idx_submission_rubric_scores_level_id ON public.submission_rubric_scores(level_id);
CREATE INDEX IF NOT EXISTS idx_submission_rubric_scores_tenant_id ON public.submission_rubric_scores(tenant_id);

-- ============================================================================
-- SUBSTITUTES
-- ============================================================================
CREATE INDEX IF NOT EXISTS idx_substitute_assignments_approved_by ON public.substitute_assignments(approved_by);
CREATE INDEX IF NOT EXISTS idx_substitute_assignments_class_id ON public.substitute_assignments(class_id);
CREATE INDEX IF NOT EXISTS idx_substitute_assignments_original_teacher_id ON public.substitute_assignments(original_teacher_id);
CREATE INDEX IF NOT EXISTS idx_substitute_assignments_subject_id ON public.substitute_assignments(subject_id);
CREATE INDEX IF NOT EXISTS idx_substitute_assignments_substitute_teacher_id ON public.substitute_assignments(substitute_teacher_id);

-- ============================================================================
-- TENANTS REGISTRY
-- ============================================================================
CREATE INDEX IF NOT EXISTS idx_tenants_registry_tenant_id ON public.tenants_registry(tenant_id);

-- ============================================================================
-- TIMETABLE
-- ============================================================================
CREATE INDEX IF NOT EXISTS idx_timetable_conflicts_resolved_by ON public.timetable_conflicts(resolved_by);
CREATE INDEX IF NOT EXISTS idx_timetable_conflicts_teacher_id ON public.timetable_conflicts(teacher_id);

-- ============================================================================
-- TRANSCRIPTS
-- ============================================================================
CREATE INDEX IF NOT EXISTS idx_transcript_requests_requested_by ON public.transcript_requests(requested_by);
CREATE INDEX IF NOT EXISTS idx_transcript_requests_tenant_id ON public.transcript_requests(tenant_id);

-- ============================================================================
-- USER INVITATIONS
-- ============================================================================
CREATE INDEX IF NOT EXISTS idx_user_invitations_invited_by ON public.user_invitations(invited_by);
CREATE INDEX IF NOT EXISTS idx_user_invitations_school_id ON public.user_invitations(school_id);
CREATE INDEX IF NOT EXISTS idx_user_invitations_v2_class_id ON public.user_invitations_v2(class_id);
CREATE INDEX IF NOT EXISTS idx_user_invitations_v2_department_id ON public.user_invitations_v2(department_id);
CREATE INDEX IF NOT EXISTS idx_user_invitations_v2_invited_by ON public.user_invitations_v2(invited_by);
