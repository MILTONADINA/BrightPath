-- =====================================================
-- Migration: Real Tenant-Scoped RLS Policies
-- =====================================================
-- CRITICAL SECURITY FIX: Replaces "USING (true)" bypass policies
-- with proper tenant isolation
-- 
-- Date: 2025-12-29
-- Version: 1.0
-- =====================================================

-- =====================================================
-- STEP 1: Create helper function to get user's tenant IDs
-- =====================================================
-- This function returns all tenant_ids the current user has access to
-- via their user_roles entries

CREATE OR REPLACE FUNCTION public.get_user_tenant_ids()
RETURNS SETOF UUID
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
  SELECT DISTINCT tenant_id 
  FROM user_roles 
  WHERE user_id = auth.uid()
  AND tenant_id IS NOT NULL;
$$;

-- Grant execute to authenticated users
GRANT EXECUTE ON FUNCTION public.get_user_tenant_ids() TO authenticated;

-- =====================================================
-- STEP 2: Create function to check if user is platform admin
-- =====================================================
CREATE OR REPLACE FUNCTION public.is_platform_admin()
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM user_roles
    WHERE user_id = auth.uid()
    AND role IN ('platform_admin', 'vendor')
  );
$$;

GRANT EXECUTE ON FUNCTION public.is_platform_admin() TO authenticated;

-- =====================================================
-- STEP 3: Drop all bypass policies
-- =====================================================
-- This removes the dangerous "USING (true)" policies

DO $$
DECLARE
    policy_record RECORD;
BEGIN
    FOR policy_record IN 
        SELECT policyname, tablename 
        FROM pg_policies 
        WHERE schemaname = 'public'
        AND (policyname LIKE 'bypass_rls_%' OR policyname LIKE '%_authenticated_policy')
    LOOP
        EXECUTE format('DROP POLICY IF EXISTS %I ON %I', 
            policy_record.policyname, 
            policy_record.tablename);
        RAISE NOTICE 'Dropped policy: % on %', policy_record.policyname, policy_record.tablename;
    END LOOP;
END $$;

-- =====================================================
-- STEP 4: Create proper tenant-scoped policies
-- =====================================================

-- Helper: Create standard tenant isolation policy
CREATE OR REPLACE FUNCTION create_tenant_policy(p_table_name TEXT)
RETURNS VOID AS $$
BEGIN
    -- Check if table exists
    IF NOT EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND information_schema.tables.table_name = p_table_name) THEN
        RAISE NOTICE 'Table % does not exist, skipping', p_table_name;
        RETURN;
    END IF;
    
    -- Check if table has tenant_id column
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_schema = 'public' 
        AND information_schema.columns.table_name = p_table_name 
        AND column_name = 'tenant_id'
    ) THEN
        RAISE NOTICE 'Table % does not have tenant_id column, skipping', p_table_name;
        RETURN;
    END IF;
    
    -- Drop any existing policies on the table first
    EXECUTE format('DROP POLICY IF EXISTS tenant_isolation_%I ON %I', p_table_name, p_table_name);
    EXECUTE format('DROP POLICY IF EXISTS tenant_insert_%I ON %I', p_table_name, p_table_name);
    
    -- Create SELECT/UPDATE/DELETE policy - can only access own tenant's data
    EXECUTE format('
        CREATE POLICY tenant_isolation_%I ON %I
        FOR ALL
        TO authenticated
        USING (
            tenant_id IN (SELECT get_user_tenant_ids())
            OR is_platform_admin()
        )
        WITH CHECK (
            tenant_id IN (SELECT get_user_tenant_ids())
            OR is_platform_admin()
        )
    ', p_table_name, p_table_name);
    
    RAISE NOTICE 'Created tenant isolation policy for: %', p_table_name;
END;
$$ LANGUAGE plpgsql;

-- =====================================================
-- STEP 5: Apply tenant policies to all tenant-scoped tables
-- =====================================================

-- Core tables
SELECT create_tenant_policy('organizations');
SELECT create_tenant_policy('users');
SELECT create_tenant_policy('roles');
SELECT create_tenant_policy('user_roles');
SELECT create_tenant_policy('role_permissions');

-- Student management
SELECT create_tenant_policy('students');
SELECT create_tenant_policy('student_enrollments');
SELECT create_tenant_policy('guardians');
SELECT create_tenant_policy('student_guardians');
SELECT create_tenant_policy('student_medical_records');
SELECT create_tenant_policy('student_immunizations');
SELECT create_tenant_policy('student_house_assignments');
SELECT create_tenant_policy('student_certificates');
SELECT create_tenant_policy('student_achievements');
SELECT create_tenant_policy('counseling_sessions');
SELECT create_tenant_policy('student_report_cards');

-- Staff management
SELECT create_tenant_policy('staff');
SELECT create_tenant_policy('class_teacher_assignments');
SELECT create_tenant_policy('staff_leave_requests');
SELECT create_tenant_policy('staff_performance_reviews');
SELECT create_tenant_policy('subject_assignments');
SELECT create_tenant_policy('staff_attendance');

-- Academic structure
SELECT create_tenant_policy('academic_years');
SELECT create_tenant_policy('terms');
SELECT create_tenant_policy('semesters');
SELECT create_tenant_policy('grade_levels');
SELECT create_tenant_policy('classes');
SELECT create_tenant_policy('class_subjects');
SELECT create_tenant_policy('subjects');
SELECT create_tenant_policy('subject_categories');
SELECT create_tenant_policy('programs');
SELECT create_tenant_policy('faculties');
SELECT create_tenant_policy('departments');

-- Academic operations
SELECT create_tenant_policy('attendance_records');
SELECT create_tenant_policy('attendance_entries');
SELECT create_tenant_policy('assessments');
SELECT create_tenant_policy('assessment_types');
SELECT create_tenant_policy('grades');
SELECT create_tenant_policy('grading_scales');
SELECT create_tenant_policy('term_grade_summaries');

-- Financial
SELECT create_tenant_policy('fee_structures');
SELECT create_tenant_policy('fee_items');
SELECT create_tenant_policy('fee_categories');
SELECT create_tenant_policy('invoices');
SELECT create_tenant_policy('invoice_items');
SELECT create_tenant_policy('payments');
SELECT create_tenant_policy('payment_allocations');
SELECT create_tenant_policy('scholarships');
SELECT create_tenant_policy('sponsor_students');
SELECT create_tenant_policy('financial_accounts');
SELECT create_tenant_policy('payment_plans');
SELECT create_tenant_policy('payment_plan_installments');

-- Communication
SELECT create_tenant_policy('messages');
SELECT create_tenant_policy('message_recipients');
SELECT create_tenant_policy('announcements');
SELECT create_tenant_policy('notifications');
SELECT create_tenant_policy('sms_logs');
SELECT create_tenant_policy('email_logs');
SELECT create_tenant_policy('broadcasts');
SELECT create_tenant_policy('broadcast_recipients');

-- Library & Transport
SELECT create_tenant_policy('library_books');
SELECT create_tenant_policy('library_borrowings');
SELECT create_tenant_policy('library_fines');
SELECT create_tenant_policy('library_reservations');
SELECT create_tenant_policy('transport_routes');
SELECT create_tenant_policy('transport_stops');
SELECT create_tenant_policy('transport_route_stops');
SELECT create_tenant_policy('transport_assignments');
SELECT create_tenant_policy('transport_vehicles');
SELECT create_tenant_policy('transport_drivers');
SELECT create_tenant_policy('driver_vehicle_assignments');

-- Boarding
SELECT create_tenant_policy('dormitories');
SELECT create_tenant_policy('dormitory_rooms');
SELECT create_tenant_policy('bed_allocations');
SELECT create_tenant_policy('exeat_requests');
SELECT create_tenant_policy('university_hostels');
SELECT create_tenant_policy('hostel_rooms');
SELECT create_tenant_policy('hostel_allocations');
SELECT create_tenant_policy('mess_bills');

-- Disciplinary & Alumni
SELECT create_tenant_policy('discipline_actions');
SELECT create_tenant_policy('behavior_incidents');
SELECT create_tenant_policy('disciplinary_hearings');
SELECT create_tenant_policy('disciplinary_sanctions');
SELECT create_tenant_policy('alumni_profiles');
SELECT create_tenant_policy('alumni_employment_records');
SELECT create_tenant_policy('alumni_contributions');
SELECT create_tenant_policy('alumni_events');
SELECT create_tenant_policy('alumni_event_registrations');

-- Assets & Inventory
SELECT create_tenant_policy('asset_categories');
SELECT create_tenant_policy('assets');
SELECT create_tenant_policy('asset_maintenance');
SELECT create_tenant_policy('asset_transfers');
SELECT create_tenant_policy('inventory_items');

-- Tertiary Education
SELECT create_tenant_policy('departments_tertiary');
SELECT create_tenant_policy('courses');
SELECT create_tenant_policy('course_offerings');
SELECT create_tenant_policy('student_course_registrations');
SELECT create_tenant_policy('student_program_enrollments');
SELECT create_tenant_policy('transcripts');
SELECT create_tenant_policy('competency_units');
SELECT create_tenant_policy('competency_assessments');
SELECT create_tenant_policy('research_projects');
SELECT create_tenant_policy('industry_attachments');

-- LMS
SELECT create_tenant_policy('assignments');
SELECT create_tenant_policy('assignment_submissions');
SELECT create_tenant_policy('course_materials');
SELECT create_tenant_policy('online_quizzes');
SELECT create_tenant_policy('quiz_questions');
SELECT create_tenant_policy('quiz_attempts');
SELECT create_tenant_policy('discussion_forums');
SELECT create_tenant_policy('forum_topics');
SELECT create_tenant_policy('forum_replies');

-- Exam Management
SELECT create_tenant_policy('exam_periods');
SELECT create_tenant_policy('exam_sessions');
SELECT create_tenant_policy('exam_timetable_entries');
SELECT create_tenant_policy('exam_seating');
SELECT create_tenant_policy('exam_seating_plans');
SELECT create_tenant_policy('invigilator_assignments');
SELECT create_tenant_policy('student_exam_registrations');
SELECT create_tenant_policy('tertiary_exam_timetable');
SELECT create_tenant_policy('exam_venues');
SELECT create_tenant_policy('exam_venue_allocations');
SELECT create_tenant_policy('tertiary_exam_invigilators');

-- Extra-curricular & Other
SELECT create_tenant_policy('extra_curricular_activities');
SELECT create_tenant_policy('activity_participation');
SELECT create_tenant_policy('activity_sessions');
SELECT create_tenant_policy('calendar_events');
SELECT create_tenant_policy('documents');
SELECT create_tenant_policy('audit_logs');
SELECT create_tenant_policy('analytics_events');
SELECT create_tenant_policy('timetables');
SELECT create_tenant_policy('timetable_entries');
SELECT create_tenant_policy('clinic_visits');
SELECT create_tenant_policy('student_medications');
SELECT create_tenant_policy('houses');
SELECT create_tenant_policy('class_sections');

-- System Configuration (tenant-scoped)
SELECT create_tenant_policy('school_settings');
SELECT create_tenant_policy('notification_templates');
SELECT create_tenant_policy('tenant_subscriptions');
SELECT create_tenant_policy('integration_configs');
SELECT create_tenant_policy('custom_fields');
SELECT create_tenant_policy('custom_field_values');
SELECT create_tenant_policy('workflow_automations');
SELECT create_tenant_policy('mpesa_settings');
SELECT create_tenant_policy('country_calendar_settings');

-- =====================================================
-- STEP 6: Special policies for tables without tenant_id
-- =====================================================

-- Tenants table - users can only see tenants they belong to
DROP POLICY IF EXISTS tenant_access_tenants ON tenants;
CREATE POLICY tenant_access_tenants ON tenants
FOR ALL TO authenticated
USING (
    id IN (SELECT get_user_tenant_ids())
    OR is_platform_admin()
)
WITH CHECK (
    is_platform_admin()
);

-- Profiles table - users can read/write their own profile  
DROP POLICY IF EXISTS own_profile ON profiles;
CREATE POLICY own_profile ON profiles
FOR ALL TO authenticated
USING (id = auth.uid())
WITH CHECK (id = auth.uid());

-- Platform admins can view all profiles
DROP POLICY IF EXISTS admin_view_profiles ON profiles;
CREATE POLICY admin_view_profiles ON profiles
FOR SELECT TO authenticated
USING (is_platform_admin());

-- Permissions table - system-wide, read-only for authenticated
DROP POLICY IF EXISTS read_permissions ON permissions;
CREATE POLICY read_permissions ON permissions
FOR SELECT TO authenticated
USING (true);

-- Plan definitions - public read
DROP POLICY IF EXISTS read_plan_definitions ON plan_definitions;
CREATE POLICY read_plan_definitions ON plan_definitions
FOR SELECT TO authenticated
USING (true);

-- Country presets - public read
DROP POLICY IF EXISTS read_country_presets ON country_presets;
CREATE POLICY read_country_presets ON country_presets
FOR SELECT TO authenticated
USING (true);

-- =====================================================
-- STEP 7: Signup/Onboarding tables (special access patterns)
-- =====================================================
-- Only create if tables exist

DO $$
BEGIN
    -- Signup sessions (if table exists)
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'signup_sessions') THEN
        DROP POLICY IF EXISTS own_signup_session ON signup_sessions;
        CREATE POLICY own_signup_session ON signup_sessions
        FOR ALL TO authenticated
        USING (user_id = auth.uid())
        WITH CHECK (user_id = auth.uid());

        DROP POLICY IF EXISTS anon_create_signup ON signup_sessions;
        CREATE POLICY anon_create_signup ON signup_sessions
        FOR INSERT TO anon
        WITH CHECK (true);
    END IF;

    -- User invitations (if table exists)
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'user_invitations') THEN
        DROP POLICY IF EXISTS invitation_access ON user_invitations;
        CREATE POLICY invitation_access ON user_invitations
        FOR ALL TO authenticated
        USING (
            email = (SELECT email FROM auth.users WHERE id = auth.uid())
            OR tenant_id IN (SELECT get_user_tenant_ids())
            OR is_platform_admin()
        );
    END IF;

    -- Email verification codes (if table exists)
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'email_verification_codes') THEN
        DROP POLICY IF EXISTS own_verification_codes ON email_verification_codes;
        CREATE POLICY own_verification_codes ON email_verification_codes
        FOR ALL TO authenticated
        USING (user_id = auth.uid())
        WITH CHECK (user_id = auth.uid());
    END IF;

    -- Onboarding analytics (if table exists)
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'onboarding_analytics') THEN
        DROP POLICY IF EXISTS onboarding_analytics_access ON onboarding_analytics;
        CREATE POLICY onboarding_analytics_access ON onboarding_analytics
        FOR ALL TO authenticated
        USING (user_id = auth.uid())
        WITH CHECK (user_id = auth.uid());
    END IF;
END $$;

-- =====================================================
-- STEP 9: Cleanup helper function
-- =====================================================
DROP FUNCTION IF EXISTS create_tenant_policy(TEXT);

-- =====================================================
-- VERIFICATION QUERIES (run manually to verify)
-- =====================================================
-- SELECT tablename, policyname, permissive, cmd, qual, with_check 
-- FROM pg_policies 
-- WHERE schemaname = 'public' 
-- ORDER BY tablename, policyname;
