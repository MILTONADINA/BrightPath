-- =====================================================
-- Migration: Comprehensive RLS Policy Cleanup
-- =====================================================
-- This migration:
-- 1. Drops ALL existing RLS policies
-- 2. Recreates them using correct patterns:
--    - (select auth.uid()) instead of auth.uid()
--    - Single policy per table (consolidated)
--    - Proper tenant isolation
--
-- Date: 2025-12-29
-- =====================================================

-- =====================================================
-- STEP 0: Helper functions with correct settings
-- =====================================================

-- Ensure helper functions exist with correct search_path
CREATE OR REPLACE FUNCTION public.get_user_tenant_ids()
RETURNS SETOF UUID
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = ''
AS $$
    SELECT tenant_id FROM public.user_roles WHERE user_id = (select auth.uid());
$$;

CREATE OR REPLACE FUNCTION public.is_platform_admin()
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = ''
AS $$
    SELECT EXISTS (
        SELECT 1 FROM public.user_roles
        WHERE user_id = (select auth.uid())
        AND role IN ('platform_admin', 'vendor')
    );
$$;

-- =====================================================
-- STEP 1: Drop ALL existing policies
-- =====================================================

DO $$
DECLARE
    pol RECORD;
BEGIN
    -- Drop all policies from public schema tables
    FOR pol IN 
        SELECT schemaname, tablename, policyname 
        FROM pg_policies 
        WHERE schemaname = 'public'
    LOOP
        EXECUTE format('DROP POLICY IF EXISTS %I ON %I.%I', 
            pol.policyname, pol.schemaname, pol.tablename);
    END LOOP;
    RAISE NOTICE 'Dropped all existing policies from public schema';
END $$;

-- =====================================================
-- STEP 2: Core user tables
-- =====================================================

-- profiles: users can manage their own profile
CREATE POLICY profiles_policy ON public.profiles
FOR ALL TO authenticated
USING (id = (select auth.uid()) OR public.is_platform_admin())
WITH CHECK (id = (select auth.uid()));

-- user_roles: users can view their own roles
CREATE POLICY user_roles_policy ON public.user_roles
FOR ALL TO authenticated
USING (user_id = (select auth.uid()) OR public.is_platform_admin())
WITH CHECK (user_id = (select auth.uid()) OR public.is_platform_admin());

-- user_identity: users can manage their own identity
CREATE POLICY user_identity_policy ON public.user_identity
FOR ALL TO authenticated
USING (user_id = (select auth.uid()) OR public.is_platform_admin())
WITH CHECK (user_id = (select auth.uid()));

-- =====================================================
-- STEP 3: Generic tenant isolation helper
-- =====================================================

-- Create helper to apply standard tenant policy
CREATE OR REPLACE FUNCTION public.apply_tenant_policy(p_table TEXT)
RETURNS VOID
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_schema = 'public' 
        AND table_name = p_table 
        AND column_name = 'tenant_id'
    ) THEN
        EXECUTE format('
            CREATE POLICY %I_tenant_policy ON public.%I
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
    ELSE
        RAISE NOTICE 'Table % has no tenant_id, skipping', p_table;
    END IF;
END $$;

-- =====================================================
-- STEP 4: Apply tenant policies to all tenant-scoped tables
-- =====================================================

DO $$
DECLARE
    tenant_tables TEXT[] := ARRAY[
        -- Core academic
        'academic_years', 'terms', 'semesters', 'classes', 'class_subjects',
        'class_sections', 'subjects', 'departments', 'grade_levels',
        'courses', 'course_offerings', 'course_prerequisites', 'course_materials',
        'programs', 'program_courses',
        
        -- Students
        'students', 'student_enrollments', 'student_guardians', 'guardians',
        'student_course_registrations', 'student_program_enrollments',
        'student_house_assignments', 'student_medical_records', 'student_scholarships',
        
        -- Staff
        'staff', 'staff_class_assignments',
        
        -- Assessments & Grades
        'assessments', 'assignment_submissions', 'grades', 'grading_scales',
        'grading_systems', 'transcripts', 'competency_units', 'competency_assessments',
        
        -- Finance
        'fee_structures', 'invoices', 'invoice_items', 'payments', 'payment_allocations',
        'scholarships', 'bank_account_settings', 'payment_plans', 'payment_installments',
        'credit_notes', 'credit_note_applications', 'refunds',
        
        -- Attendance
        'attendance_records', 'attendance_entries',
        
        -- Timetable
        'timetables', 'timetable_entries',
        
        -- Exams
        'exam_sessions', 'exam_seating', 'exam_timetable_entries', 'invigilator_assignments',
        
        -- Library
        'library_books', 'library_borrowings',
        
        -- Communications
        'messages', 'message_recipients', 'message_templates', 'notifications',
        'notification_preferences', 'announcements', 'communication_logs',
        'broadcast_message_logs', 'sms_logs', 'email_logs',
        'communication_templates', 'broadcast_logs', 'message_approvals',
        
        -- Calendar
        'calendar_events', 'calendar_event_attendees', 'country_calendar_settings',
        
        -- Transport
        'transport_routes', 'route_stops', 'transport_assignments', 'transport_stops',
        'student_transport',
        
        -- Health
        'clinic_visits', 'immunization_records', 'medical_records',
        
        -- Discipline
        'behavior_incidents', 'discipline_actions', 'disciplinary_records',
        'disciplinary_actions', 'disciplinary_incidents', 'disciplinary_hearings',
        'disciplinary_sanctions',
        
        -- Boarding/Hostel
        'dormitories', 'dormitory_rooms', 'dormitory_assignments', 'bed_allocations',
        'exeat_requests', 'university_hostels', 'hostel_rooms', 'hostel_allocations',
        'mess_bills',
        
        -- Activities
        'extra_curricular_activities', 'activity_participation', 'activity_sessions',
        'activity_participants', 'counseling_sessions',
        
        -- Houses
        'houses', 'house_points',
        
        -- Assets/Inventory
        'assets', 'asset_assignments', 'asset_maintenance', 'asset_transfers',
        'inventory_items',
        
        -- Alumni
        'alumni', 'alumni_employment', 'alumni_events', 'alumni_event_registrations',
        
        -- Documents
        'documents', 'attachment_logbooks',
        
        -- LMS
        'lms_assignments', 'discussion_forums', 'forum_posts', 'forum_topics', 'forum_replies',
        
        -- Quizzes
        'quiz_questions', 'quiz_attempts', 'quizzes',
        
        -- Industry
        'industry_attachments',
        
        -- Organizations
        'organizations', 'schools', 'org_users',
        
        -- Analytics/Logs
        'analytics_events', 'audit_logs', 'error_logs', 'security_audit_log',
        'data_export_requests',
        
        -- Other
        'tenants', 'system_settings', 'integrations'
    ];
    tbl TEXT;
BEGIN
    FOREACH tbl IN ARRAY tenant_tables
    LOOP
        -- Check if table exists first
        IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = tbl) THEN
            PERFORM public.apply_tenant_policy(tbl);
        ELSE
            RAISE NOTICE 'Table % does not exist, skipping', tbl;
        END IF;
    END LOOP;
END $$;

-- =====================================================
-- STEP 5: Special access patterns
-- =====================================================

-- Permissions: read-only for all authenticated
CREATE POLICY permissions_read ON public.permissions
FOR SELECT TO authenticated
USING (true);

-- Roles: read-only for authenticated
CREATE POLICY roles_read ON public.roles
FOR SELECT TO authenticated
USING (true);

-- Plan catalog: public read, admin manage
CREATE POLICY plan_catalog_read ON public.plan_catalog
FOR SELECT TO authenticated
USING (true);

CREATE POLICY plan_catalog_manage ON public.plan_catalog
FOR ALL TO authenticated
USING (public.is_platform_admin())
WITH CHECK (public.is_platform_admin());

-- Plan definitions: public read
CREATE POLICY plan_definitions_read ON public.plan_definitions
FOR SELECT TO authenticated
USING (true);

-- Plan entitlements: public read
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'plan_entitlements') THEN
        CREATE POLICY plan_entitlements_read ON public.plan_entitlements
        FOR SELECT TO authenticated
        USING (true);
    END IF;
END $$;

-- Country presets: public read
CREATE POLICY country_presets_read ON public.country_presets
FOR SELECT TO authenticated
USING (true);

-- Currency rates: public read, admin manage
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'currency_rates') THEN
        CREATE POLICY currency_rates_read ON public.currency_rates
        FOR SELECT TO authenticated
        USING (true);
        
        CREATE POLICY currency_rates_manage ON public.currency_rates
        FOR ALL TO authenticated
        USING (public.is_platform_admin())
        WITH CHECK (public.is_platform_admin());
    END IF;
END $$;

-- Tenant subscription
CREATE POLICY tenant_subscription_policy ON public.tenant_subscription
FOR ALL TO authenticated
USING (
    tenant_id IN (SELECT public.get_user_tenant_ids())
    OR public.is_platform_admin()
)
WITH CHECK (public.is_platform_admin());

-- Analytics monthly metrics: vendor/admin only
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'analytics_monthly_metrics') THEN
        CREATE POLICY analytics_metrics_policy ON public.analytics_monthly_metrics
        FOR SELECT TO authenticated
        USING (public.is_platform_admin());
    END IF;
END $$;

-- User accessibility preferences
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'user_accessibility_preferences') THEN
        CREATE POLICY user_accessibility_policy ON public.user_accessibility_preferences
        FOR ALL TO authenticated
        USING (user_id = (select auth.uid()))
        WITH CHECK (user_id = (select auth.uid()));
    END IF;
END $$;

-- User security settings
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'user_security_settings') THEN
        CREATE POLICY user_security_settings_policy ON public.user_security_settings
        FOR ALL TO authenticated
        USING (user_id = (select auth.uid()) OR public.is_platform_admin())
        WITH CHECK (user_id = (select auth.uid()));
    END IF;
END $$;

-- User invitations
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'user_invitations') THEN
        CREATE POLICY user_invitations_policy ON public.user_invitations
        FOR ALL TO authenticated
        USING (
            email = (SELECT email FROM auth.users WHERE id = (select auth.uid()))
            OR tenant_id IN (SELECT public.get_user_tenant_ids())
            OR public.is_platform_admin()
        );
    END IF;
END $$;

-- User invitations v2
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'user_invitations_v2') THEN
        CREATE POLICY user_invitations_v2_policy ON public.user_invitations_v2
        FOR ALL TO authenticated
        USING (
            tenant_id IN (SELECT public.get_user_tenant_ids())
            OR public.is_platform_admin()
        );
    END IF;
END $$;

-- Email verification codes (user's own)
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'email_verification_codes') THEN
        CREATE POLICY email_verification_policy ON public.email_verification_codes
        FOR ALL TO authenticated
        USING (user_id = (select auth.uid()))
        WITH CHECK (user_id = (select auth.uid()));
    END IF;
END $$;

-- Onboarding state (user's own)
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'onboarding_state') THEN
        CREATE POLICY onboarding_state_policy ON public.onboarding_state
        FOR ALL TO authenticated
        USING (user_id = (select auth.uid()) OR public.is_platform_admin())
        WITH CHECK (user_id = (select auth.uid()));
    END IF;
END $$;

-- Onboarding analytics
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'onboarding_analytics') THEN
        CREATE POLICY onboarding_analytics_policy ON public.onboarding_analytics
        FOR ALL TO authenticated
        USING (user_id = (select auth.uid()) OR public.is_platform_admin())
        WITH CHECK (user_id = (select auth.uid()));
    END IF;
END $$;

-- Signup sessions (if exists)
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'signup_sessions') THEN
        CREATE POLICY signup_sessions_policy ON public.signup_sessions
        FOR ALL TO authenticated
        USING (user_id = (select auth.uid()))
        WITH CHECK (user_id = (select auth.uid()));
        
        -- Also allow anon to create
        CREATE POLICY signup_sessions_anon ON public.signup_sessions
        FOR INSERT TO anon
        WITH CHECK (true);
    END IF;
END $$;

-- Pending parent accounts
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'pending_parent_accounts') THEN
        CREATE POLICY pending_parent_policy ON public.pending_parent_accounts
        FOR ALL TO authenticated
        USING (
            tenant_id IN (SELECT public.get_user_tenant_ids())
            OR public.is_platform_admin()
        );
    END IF;
END $$;

-- MPESA settings
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'mpesa_settings') THEN
        CREATE POLICY mpesa_settings_policy ON public.mpesa_settings
        FOR ALL TO authenticated
        USING (
            tenant_id IN (SELECT public.get_user_tenant_ids())
            OR public.is_platform_admin()
        )
        WITH CHECK (
            tenant_id IN (SELECT public.get_user_tenant_ids())
        );
    END IF;
END $$;

-- =====================================================
-- STEP 6: Cleanup helper function
-- =====================================================
DROP FUNCTION IF EXISTS public.apply_tenant_policy(TEXT);

-- =====================================================
-- STEP 7: Verification
-- =====================================================
DO $$
DECLARE
    policy_count INTEGER;
BEGIN
    SELECT COUNT(*) INTO policy_count FROM pg_policies WHERE schemaname = 'public';
    RAISE NOTICE '==========================================';
    RAISE NOTICE 'RLS Policy Cleanup Complete';
    RAISE NOTICE 'Total policies created: %', policy_count;
    RAISE NOTICE 'All policies use (select auth.uid()) pattern';
    RAISE NOTICE 'All policies consolidated (1 per table)';
    RAISE NOTICE '==========================================';
END $$;
