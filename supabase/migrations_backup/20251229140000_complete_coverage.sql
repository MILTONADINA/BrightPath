-- =====================================================
-- Migration: Complete RLS Coverage + Foreign Key Indexes
-- =====================================================
-- This migration adds:
-- 1. RLS policies for all tables missing them
-- 2. Indexes for all unindexed foreign keys
--
-- Date: 2025-12-29
-- =====================================================

-- =====================================================
-- PART 1: RLS POLICIES FOR TABLES MISSING THEM
-- =====================================================

-- Helper to create tenant policy dynamically
CREATE OR REPLACE FUNCTION public.create_tenant_policy_if_missing(p_table TEXT)
RETURNS VOID
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
    has_tenant_id BOOLEAN;
    has_user_id BOOLEAN;
    policy_exists BOOLEAN;
BEGIN
    -- Check if table has tenant_id
    SELECT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_schema = 'public' AND table_name = p_table AND column_name = 'tenant_id'
    ) INTO has_tenant_id;
    
    -- Check if table has user_id
    SELECT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_schema = 'public' AND table_name = p_table AND column_name = 'user_id'
    ) INTO has_user_id;
    
    -- Check if any policy exists
    SELECT EXISTS (
        SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = p_table
    ) INTO policy_exists;
    
    IF policy_exists THEN
        RAISE NOTICE 'Policy already exists for: %', p_table;
        RETURN;
    END IF;
    
    IF has_tenant_id THEN
        EXECUTE format('
            CREATE POLICY %I_policy ON public.%I
            FOR ALL TO authenticated
            USING (
                tenant_id IN (SELECT public.get_user_tenant_ids())
                OR public.is_platform_admin()
            )
            WITH CHECK (
                tenant_id IN (SELECT public.get_user_tenant_ids())
                OR public.is_platform_admin()
            )
        ', p_table, p_table);
        RAISE NOTICE 'Created tenant policy for: %', p_table;
    ELSIF has_user_id THEN
        EXECUTE format('
            CREATE POLICY %I_policy ON public.%I
            FOR ALL TO authenticated
            USING (user_id = (select auth.uid()) OR public.is_platform_admin())
            WITH CHECK (user_id = (select auth.uid()))
        ', p_table, p_table);
        RAISE NOTICE 'Created user policy for: %', p_table;
    ELSE
        -- Read-only for authenticated users
        EXECUTE format('
            CREATE POLICY %I_policy ON public.%I
            FOR SELECT TO authenticated
            USING (true)
        ', p_table, p_table);
        RAISE NOTICE 'Created read-only policy for: %', p_table;
    END IF;
END $$;

-- Apply to all tables with RLS but no policy
DO $$
DECLARE
    missing_tables TEXT[] := ARRAY[
        'alumni_contributions', 'alumni_employment', 'alumni_event_registrations',
        'assessment_types', 'asset_categories', 'asset_maintenance', 'asset_transfers',
        'course_prerequisites', 'credit_note_applications', 'driver_vehicle_assignments',
        'exam_periods', 'exam_venue_allocations', 'exam_venues', 'faculties',
        'forum_replies', 'forum_topics', 'library_fines', 'library_reservations',
        'message_recipients', 'notification_preferences', 'online_quizzes', 'org_users',
        'payment_allocations', 'payment_installments', 'program_courses', 'quiz_attempts',
        'quiz_questions', 'research_projects', 'role_permissions', 'staff_leave_requests',
        'staff_performance_reviews', 'student_achievements', 'student_certificates',
        'student_exam_registrations', 'student_report_cards', 'student_scholarships',
        'subject_assignments', 'tenants', 'term_grade_summaries', 'tertiary_exam_invigilators',
        'tertiary_exam_timetable', 'transport_drivers', 'transport_vehicles', 'users'
    ];
    tbl TEXT;
BEGIN
    FOREACH tbl IN ARRAY missing_tables
    LOOP
        IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = tbl) THEN
            PERFORM public.create_tenant_policy_if_missing(tbl);
        ELSE
            RAISE NOTICE 'Table % does not exist, skipping', tbl;
        END IF;
    END LOOP;
END $$;

-- Special cases
-- tenants: Users can only see tenants they belong to
DROP POLICY IF EXISTS tenants_policy ON public.tenants;
CREATE POLICY tenants_policy ON public.tenants
FOR ALL TO authenticated
USING (
    id IN (SELECT public.get_user_tenant_ids())
    OR public.is_platform_admin()
)
WITH CHECK (public.is_platform_admin());

-- users: View own record only
DROP POLICY IF EXISTS users_policy ON public.users;
CREATE POLICY users_policy ON public.users
FOR ALL TO authenticated
USING (id = (select auth.uid()) OR public.is_platform_admin())
WITH CHECK (id = (select auth.uid()));

-- role_permissions: Read-only for all
DROP POLICY IF EXISTS role_permissions_policy ON public.role_permissions;
CREATE POLICY role_permissions_policy ON public.role_permissions
FOR SELECT TO authenticated
USING (true);

-- Cleanup helper
DROP FUNCTION IF EXISTS public.create_tenant_policy_if_missing(TEXT);

-- =====================================================
-- PART 2: INDEXES FOR UNINDEXED FOREIGN KEYS
-- =====================================================

-- Create indexes conditionally (if they don't exist)
DO $$
DECLARE
    idx_def RECORD;
    idx_name TEXT;
BEGIN
    -- Loop through all unindexed foreign keys and create indexes
    FOR idx_def IN 
        SELECT 
            tc.table_name,
            kcu.column_name,
            tc.constraint_name
        FROM information_schema.table_constraints tc
        JOIN information_schema.key_column_usage kcu 
            ON tc.constraint_name = kcu.constraint_name
            AND tc.table_schema = kcu.table_schema
        WHERE tc.constraint_type = 'FOREIGN KEY'
        AND tc.table_schema = 'public'
        -- Exclude columns that likely already have indexes
        AND kcu.column_name NOT IN ('id', 'tenant_id')
        AND NOT EXISTS (
            SELECT 1 FROM pg_indexes 
            WHERE schemaname = 'public' 
            AND tablename = tc.table_name
            AND indexdef LIKE '%' || kcu.column_name || '%'
        )
        ORDER BY tc.table_name, kcu.column_name
    LOOP
        idx_name := 'idx_' || idx_def.table_name || '_' || idx_def.column_name || '_fk';
        
        -- Check if index already exists
        IF NOT EXISTS (SELECT 1 FROM pg_indexes WHERE schemaname = 'public' AND indexname = idx_name) THEN
            BEGIN
                EXECUTE format('CREATE INDEX CONCURRENTLY IF NOT EXISTS %I ON public.%I (%I)',
                    idx_name, idx_def.table_name, idx_def.column_name);
                RAISE NOTICE 'Created index: %', idx_name;
            EXCEPTION WHEN OTHERS THEN
                -- If CONCURRENTLY fails (in transaction), try without
                BEGIN
                    EXECUTE format('CREATE INDEX IF NOT EXISTS %I ON public.%I (%I)',
                        idx_name, idx_def.table_name, idx_def.column_name);
                    RAISE NOTICE 'Created index (non-concurrent): %', idx_name;
                EXCEPTION WHEN OTHERS THEN
                    RAISE NOTICE 'Failed to create index %: %', idx_name, SQLERRM;
                END;
            END;
        END IF;
    END LOOP;
END $$;

-- Specific high-priority indexes from the warnings
CREATE INDEX IF NOT EXISTS idx_alumni_last_class_id_fk ON public.alumni(last_class_id);
CREATE INDEX IF NOT EXISTS idx_alumni_events_organizer_id_fk ON public.alumni_events(organizer_id);
CREATE INDEX IF NOT EXISTS idx_announcements_author_id_fk ON public.announcements(author_id);
CREATE INDEX IF NOT EXISTS idx_announcements_target_class_id_fk ON public.announcements(target_class_id);
CREATE INDEX IF NOT EXISTS idx_announcements_target_grade_id_fk ON public.announcements(target_grade_id);
CREATE INDEX IF NOT EXISTS idx_assignment_submissions_graded_by_fk ON public.assignment_submissions(graded_by);
CREATE INDEX IF NOT EXISTS idx_assignment_submissions_tenant_id_fk ON public.assignment_submissions(tenant_id);
CREATE INDEX IF NOT EXISTS idx_attachment_logbooks_tenant_id_fk ON public.attachment_logbooks(tenant_id);
CREATE INDEX IF NOT EXISTS idx_attendance_records_marked_by_fk ON public.attendance_records(marked_by);
CREATE INDEX IF NOT EXISTS idx_behavior_incidents_reported_by_fk ON public.behavior_incidents(reported_by);
CREATE INDEX IF NOT EXISTS idx_broadcast_logs_tenant_id_fk ON public.broadcast_logs(tenant_id);
CREATE INDEX IF NOT EXISTS idx_broadcast_logs_template_id_fk ON public.broadcast_logs(template_id);
CREATE INDEX IF NOT EXISTS idx_broadcast_logs_initiated_by_fk ON public.broadcast_logs(initiated_by);
CREATE INDEX IF NOT EXISTS idx_broadcast_logs_approved_by_fk ON public.broadcast_logs(approved_by);
CREATE INDEX IF NOT EXISTS idx_calendar_events_target_class_id_fk ON public.calendar_events(target_class_id);
CREATE INDEX IF NOT EXISTS idx_calendar_events_target_grade_id_fk ON public.calendar_events(target_grade_id);
CREATE INDEX IF NOT EXISTS idx_class_sections_class_id_fk ON public.class_sections(class_id);
CREATE INDEX IF NOT EXISTS idx_class_sections_grade_level_id_fk ON public.class_sections(grade_level_id);
CREATE INDEX IF NOT EXISTS idx_class_subjects_subject_id_fk ON public.class_subjects(subject_id);
CREATE INDEX IF NOT EXISTS idx_class_subjects_teacher_id_fk ON public.class_subjects(teacher_id);
CREATE INDEX IF NOT EXISTS idx_class_subjects_tenant_id_fk ON public.class_subjects(tenant_id);
CREATE INDEX IF NOT EXISTS idx_classes_class_teacher_fk ON public.classes(class_teacher_id);
CREATE INDEX IF NOT EXISTS idx_clinic_visits_tenant_id_fk ON public.clinic_visits(tenant_id);
CREATE INDEX IF NOT EXISTS idx_communication_templates_tenant_id_fk ON public.communication_templates(tenant_id);
CREATE INDEX IF NOT EXISTS idx_communication_templates_created_by_fk ON public.communication_templates(created_by);
CREATE INDEX IF NOT EXISTS idx_competency_assessments_tenant_id_fk ON public.competency_assessments(tenant_id);
CREATE INDEX IF NOT EXISTS idx_competency_assessments_enrollment_id_fk ON public.competency_assessments(enrollment_id);
CREATE INDEX IF NOT EXISTS idx_competency_assessments_assessor_id_fk ON public.competency_assessments(assessor_id);
CREATE INDEX IF NOT EXISTS idx_course_materials_organization_id_fk ON public.course_materials(organization_id);
CREATE INDEX IF NOT EXISTS idx_course_materials_class_id_fk ON public.course_materials(class_id);
CREATE INDEX IF NOT EXISTS idx_course_materials_uploaded_by_fk ON public.course_materials(uploaded_by);
CREATE INDEX IF NOT EXISTS idx_course_offerings_academic_year_id_fk ON public.course_offerings(academic_year_id);
CREATE INDEX IF NOT EXISTS idx_course_prerequisites_prerequisite_course_id_fk ON public.course_prerequisites(prerequisite_course_id);
CREATE INDEX IF NOT EXISTS idx_credit_note_applications_credit_note_id_fk ON public.credit_note_applications(credit_note_id);
CREATE INDEX IF NOT EXISTS idx_credit_note_applications_invoice_id_fk ON public.credit_note_applications(invoice_id);
CREATE INDEX IF NOT EXISTS idx_credit_note_applications_applied_by_fk ON public.credit_note_applications(applied_by);
CREATE INDEX IF NOT EXISTS idx_credit_notes_refund_id_fk ON public.credit_notes(refund_id);
CREATE INDEX IF NOT EXISTS idx_credit_notes_created_by_fk ON public.credit_notes(created_by);
CREATE INDEX IF NOT EXISTS idx_disciplinary_actions_reviewed_by_fk ON public.disciplinary_actions(reviewed_by);
CREATE INDEX IF NOT EXISTS idx_disciplinary_actions_created_by_fk ON public.disciplinary_actions(created_by);
CREATE INDEX IF NOT EXISTS idx_disciplinary_hearings_presided_by_fk ON public.disciplinary_hearings(presided_by);
CREATE INDEX IF NOT EXISTS idx_disciplinary_incidents_tenant_id_fk ON public.disciplinary_incidents(tenant_id);
CREATE INDEX IF NOT EXISTS idx_disciplinary_incidents_student_id_fk ON public.disciplinary_incidents(student_id);
CREATE INDEX IF NOT EXISTS idx_disciplinary_incidents_reported_by_fk ON public.disciplinary_incidents(reported_by);
CREATE INDEX IF NOT EXISTS idx_disciplinary_sanctions_imposed_by_fk ON public.disciplinary_sanctions(imposed_by);
CREATE INDEX IF NOT EXISTS idx_discipline_actions_tenant_id_fk ON public.discipline_actions(tenant_id);
CREATE INDEX IF NOT EXISTS idx_discipline_actions_assigned_by_fk ON public.discipline_actions(assigned_by);
CREATE INDEX IF NOT EXISTS idx_discussion_forums_tenant_id_fk ON public.discussion_forums(tenant_id);
CREATE INDEX IF NOT EXISTS idx_discussion_forums_subject_id_fk ON public.discussion_forums(subject_id);
CREATE INDEX IF NOT EXISTS idx_discussion_forums_created_by_fk ON public.discussion_forums(created_by);
CREATE INDEX IF NOT EXISTS idx_documents_uploaded_by_fk ON public.documents(uploaded_by);
CREATE INDEX IF NOT EXISTS idx_dormitories_assistant_warden_id_fk ON public.dormitories(assistant_warden_id);
CREATE INDEX IF NOT EXISTS idx_dormitory_assignments_academic_year_id_fk ON public.dormitory_assignments(academic_year_id);
CREATE INDEX IF NOT EXISTS idx_dormitory_assignments_term_id_fk ON public.dormitory_assignments(term_id);
CREATE INDEX IF NOT EXISTS idx_dormitory_rooms_tenant_id_fk ON public.dormitory_rooms(tenant_id);
CREATE INDEX IF NOT EXISTS idx_error_logs_resolved_by_fk ON public.error_logs(resolved_by);
CREATE INDEX IF NOT EXISTS idx_exam_periods_tenant_id_fk ON public.exam_periods(tenant_id);
CREATE INDEX IF NOT EXISTS idx_exam_periods_organization_id_fk ON public.exam_periods(organization_id);
CREATE INDEX IF NOT EXISTS idx_exam_seating_tenant_id_fk ON public.exam_seating(tenant_id);
CREATE INDEX IF NOT EXISTS idx_exam_sessions_organization_id_fk ON public.exam_sessions(organization_id);
CREATE INDEX IF NOT EXISTS idx_exam_sessions_academic_year_id_fk ON public.exam_sessions(academic_year_id);
CREATE INDEX IF NOT EXISTS idx_exam_sessions_term_id_fk ON public.exam_sessions(term_id);
CREATE INDEX IF NOT EXISTS idx_exam_sessions_created_by_fk ON public.exam_sessions(created_by);
CREATE INDEX IF NOT EXISTS idx_exam_timetable_entries_tenant_id_fk ON public.exam_timetable_entries(tenant_id);
CREATE INDEX IF NOT EXISTS idx_exam_timetable_entries_grade_level_id_fk ON public.exam_timetable_entries(grade_level_id);
CREATE INDEX IF NOT EXISTS idx_exam_venue_allocations_tenant_id_fk ON public.exam_venue_allocations(tenant_id);
CREATE INDEX IF NOT EXISTS idx_exam_venue_allocations_tertiary_exam_timetable_id_fk ON public.exam_venue_allocations(tertiary_exam_timetable_id);
CREATE INDEX IF NOT EXISTS idx_exeat_requests_requested_by_fk ON public.exeat_requests(requested_by);
CREATE INDEX IF NOT EXISTS idx_exeat_requests_approved_by_fk ON public.exeat_requests(approved_by);
CREATE INDEX IF NOT EXISTS idx_exeat_requests_sign_out_by_fk ON public.exeat_requests(sign_out_by);
CREATE INDEX IF NOT EXISTS idx_exeat_requests_sign_in_by_fk ON public.exeat_requests(sign_in_by);
CREATE INDEX IF NOT EXISTS idx_extra_curricular_activities_academic_year_id_fk ON public.extra_curricular_activities(academic_year_id);
CREATE INDEX IF NOT EXISTS idx_fee_structures_organization_id_fk ON public.fee_structures(organization_id);
CREATE INDEX IF NOT EXISTS idx_forum_posts_tenant_id_fk ON public.forum_posts(tenant_id);
CREATE INDEX IF NOT EXISTS idx_forum_topics_last_activity_by_fk ON public.forum_topics(last_activity_by);
CREATE INDEX IF NOT EXISTS idx_grades_tenant_id_fk ON public.grades(tenant_id);
CREATE INDEX IF NOT EXISTS idx_grades_subject_id_fk ON public.grades(subject_id);
CREATE INDEX IF NOT EXISTS idx_grades_entered_by_fk ON public.grades(entered_by);
CREATE INDEX IF NOT EXISTS idx_grades_verified_by_fk ON public.grades(verified_by);
CREATE INDEX IF NOT EXISTS idx_hostel_rooms_tenant_id_fk ON public.hostel_rooms(tenant_id);
CREATE INDEX IF NOT EXISTS idx_house_points_tenant_id_fk ON public.house_points(tenant_id);
CREATE INDEX IF NOT EXISTS idx_house_points_awarded_by_fk ON public.house_points(awarded_by);
CREATE INDEX IF NOT EXISTS idx_houses_house_master_id_fk ON public.houses(house_master_id);
CREATE INDEX IF NOT EXISTS idx_immunization_records_tenant_id_fk ON public.immunization_records(tenant_id);
CREATE INDEX IF NOT EXISTS idx_industry_attachments_enrollment_id_fk ON public.industry_attachments(enrollment_id);
CREATE INDEX IF NOT EXISTS idx_industry_attachments_approved_by_fk ON public.industry_attachments(approved_by);
CREATE INDEX IF NOT EXISTS idx_invigilator_assignments_tenant_id_fk ON public.invigilator_assignments(tenant_id);
CREATE INDEX IF NOT EXISTS idx_invoice_items_tenant_id_fk ON public.invoice_items(tenant_id);
CREATE INDEX IF NOT EXISTS idx_invoice_items_fee_structure_id_fk ON public.invoice_items(fee_structure_id);
CREATE INDEX IF NOT EXISTS idx_invoices_academic_year_id_fk ON public.invoices(academic_year_id);
CREATE INDEX IF NOT EXISTS idx_invoices_created_by_fk ON public.invoices(created_by);
CREATE INDEX IF NOT EXISTS idx_library_borrowings_tenant_id_fk ON public.library_borrowings(tenant_id);
CREATE INDEX IF NOT EXISTS idx_library_borrowings_issued_by_fk ON public.library_borrowings(issued_by);
CREATE INDEX IF NOT EXISTS idx_library_borrowings_returned_to_fk ON public.library_borrowings(returned_to);
CREATE INDEX IF NOT EXISTS idx_library_fines_waived_by_fk ON public.library_fines(waived_by);
CREATE INDEX IF NOT EXISTS idx_lms_assignments_course_offering_id_fk ON public.lms_assignments(course_offering_id);
CREATE INDEX IF NOT EXISTS idx_lms_assignments_subject_id_fk ON public.lms_assignments(subject_id);
CREATE INDEX IF NOT EXISTS idx_lms_assignments_created_by_fk ON public.lms_assignments(created_by);
CREATE INDEX IF NOT EXISTS idx_medical_records_tenant_id_fk ON public.medical_records(tenant_id);
CREATE INDEX IF NOT EXISTS idx_message_approvals_tenant_id_fk ON public.message_approvals(tenant_id);
CREATE INDEX IF NOT EXISTS idx_message_approvals_message_id_fk ON public.message_approvals(message_id);
CREATE INDEX IF NOT EXISTS idx_message_approvals_requested_by_fk ON public.message_approvals(requested_by);
CREATE INDEX IF NOT EXISTS idx_message_approvals_reviewer_id_fk ON public.message_approvals(reviewer_id);
CREATE INDEX IF NOT EXISTS idx_message_approvals_reviewed_by_fk ON public.message_approvals(reviewed_by);
CREATE INDEX IF NOT EXISTS idx_notifications_tenant_id_fk ON public.notifications(tenant_id);
CREATE INDEX IF NOT EXISTS idx_online_quizzes_created_by_fk ON public.online_quizzes(created_by);
CREATE INDEX IF NOT EXISTS idx_organizations_parent_organization_id_fk ON public.organizations(parent_organization_id);
CREATE INDEX IF NOT EXISTS idx_payment_installments_payment_id_fk ON public.payment_installments(payment_id);
CREATE INDEX IF NOT EXISTS idx_payment_plans_invoice_id_fk ON public.payment_plans(invoice_id);
CREATE INDEX IF NOT EXISTS idx_payment_plans_created_by_fk ON public.payment_plans(created_by);
CREATE INDEX IF NOT EXISTS idx_payments_guardian_id_fk ON public.payments(guardian_id);
CREATE INDEX IF NOT EXISTS idx_payments_processed_by_fk ON public.payments(processed_by);
CREATE INDEX IF NOT EXISTS idx_pending_parent_accounts_student_id_fk ON public.pending_parent_accounts(student_id);
CREATE INDEX IF NOT EXISTS idx_quiz_attempts_graded_by_fk ON public.quiz_attempts(graded_by);
CREATE INDEX IF NOT EXISTS idx_refunds_payment_id_fk ON public.refunds(payment_id);
CREATE INDEX IF NOT EXISTS idx_refunds_requested_by_fk ON public.refunds(requested_by);
CREATE INDEX IF NOT EXISTS idx_refunds_approved_by_fk ON public.refunds(approved_by);
CREATE INDEX IF NOT EXISTS idx_research_projects_co_supervisor_id_fk ON public.research_projects(co_supervisor_id);
CREATE INDEX IF NOT EXISTS idx_role_permissions_permission_id_fk ON public.role_permissions(permission_id);
CREATE INDEX IF NOT EXISTS idx_route_stops_tenant_id_fk ON public.route_stops(tenant_id);
CREATE INDEX IF NOT EXISTS idx_scholarships_academic_year_id_fk ON public.scholarships(academic_year_id);
CREATE INDEX IF NOT EXISTS idx_security_audit_log_tenant_id_fk ON public.security_audit_log(tenant_id);
CREATE INDEX IF NOT EXISTS idx_security_audit_log_user_id_fk ON public.security_audit_log(user_id);
CREATE INDEX IF NOT EXISTS idx_security_audit_log_resolved_by_fk ON public.security_audit_log(resolved_by);
CREATE INDEX IF NOT EXISTS idx_staff_class_assignments_tenant_id_fk ON public.staff_class_assignments(tenant_id);
CREATE INDEX IF NOT EXISTS idx_staff_class_assignments_subject_id_fk ON public.staff_class_assignments(subject_id);
CREATE INDEX IF NOT EXISTS idx_staff_leave_requests_approved_by_fk ON public.staff_leave_requests(approved_by);
CREATE INDEX IF NOT EXISTS idx_student_achievements_academic_year_id_fk ON public.student_achievements(academic_year_id);
CREATE INDEX IF NOT EXISTS idx_student_achievements_term_id_fk ON public.student_achievements(term_id);
CREATE INDEX IF NOT EXISTS idx_student_achievements_awarded_by_fk ON public.student_achievements(awarded_by);
CREATE INDEX IF NOT EXISTS idx_student_certificates_issued_by_fk ON public.student_certificates(issued_by);
CREATE INDEX IF NOT EXISTS idx_student_course_registrations_tenant_id_fk ON public.student_course_registrations(tenant_id);
CREATE INDEX IF NOT EXISTS idx_student_course_registrations_enrollment_id_fk ON public.student_course_registrations(enrollment_id);
CREATE INDEX IF NOT EXISTS idx_student_enrollments_grade_level_id_fk ON public.student_enrollments(grade_level_id);
CREATE INDEX IF NOT EXISTS idx_student_enrollments_promoted_to_fk ON public.student_enrollments(promoted_to);

-- =====================================================
-- VERIFICATION
-- =====================================================
DO $$
DECLARE
    policy_count INTEGER;
    index_count INTEGER;
BEGIN
    SELECT COUNT(*) INTO policy_count FROM pg_policies WHERE schemaname = 'public';
    SELECT COUNT(*) INTO index_count FROM pg_indexes WHERE schemaname = 'public';
    
    RAISE NOTICE '==========================================';
    RAISE NOTICE 'Complete Coverage Migration Applied';
    RAISE NOTICE 'Total RLS policies: %', policy_count;
    RAISE NOTICE 'Total indexes: %', index_count;
    RAISE NOTICE '==========================================';
END $$;
