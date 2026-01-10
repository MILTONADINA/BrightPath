-- =====================================================
-- Migration: Complete RLS Coverage for All Tables
-- =====================================================
-- Description: Ensures all tables have RLS enabled and proper tenant isolation
-- Date: 2025-01-20
-- =====================================================

-- =====================================================
-- STEP 1: Enable RLS on any tables that might be missing it
-- =====================================================

-- Houses and House Points (Extra-Curricular)
ALTER TABLE IF EXISTS houses ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS house_points ENABLE ROW LEVEL SECURITY;

-- Attachment Logbooks (TVET)
ALTER TABLE IF EXISTS attachment_logbooks ENABLE ROW LEVEL SECURITY;

-- Route Stops (Transport)
ALTER TABLE IF EXISTS route_stops ENABLE ROW LEVEL SECURITY;

-- Alumni
ALTER TABLE IF EXISTS alumni ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS alumni_employment ENABLE ROW LEVEL SECURITY;

-- Departments
ALTER TABLE IF EXISTS departments ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS staff_departments ENABLE ROW LEVEL SECURITY;

-- Leave Management (Skip - tables do not exist in current schema)
-- ALTER TABLE IF EXISTS staff_leave_balances ENABLE ROW LEVEL SECURITY;
-- ALTER TABLE IF EXISTS leave_type_configs ENABLE ROW LEVEL SECURITY;

-- Grade Components (Skip - table does not exist)
-- ALTER TABLE IF EXISTS grade_components ENABLE ROW LEVEL SECURITY;

-- Communication
ALTER TABLE IF EXISTS message_templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS communication_logs ENABLE ROW LEVEL SECURITY;

-- Grading Systems
ALTER TABLE IF EXISTS grading_systems ENABLE ROW LEVEL SECURITY;

-- Forum posts and replies
ALTER TABLE IF EXISTS forum_posts ENABLE ROW LEVEL SECURITY;

-- Country presets (read-only for all)
ALTER TABLE IF EXISTS country_presets ENABLE ROW LEVEL SECURITY;

-- Immunization Records
ALTER TABLE IF EXISTS immunization_records ENABLE ROW LEVEL SECURITY;

-- LMS Assignments
ALTER TABLE IF EXISTS lms_assignments ENABLE ROW LEVEL SECURITY;

-- =====================================================
-- STEP 2: Create Tenant Isolation Policies
-- =====================================================

-- Helper function to check tenant membership
-- CHANGED: Moved from auth schema to public schema to avoid permission errors
CREATE OR REPLACE FUNCTION public.user_has_tenant_access(check_tenant_id uuid)
RETURNS boolean AS $$
BEGIN
  -- Allow if user's profile has this tenant_id
  RETURN EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid()
    AND tenant_id = check_tenant_id
  );
EXCEPTION
  WHEN OTHERS THEN
    RETURN false;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER STABLE;

-- =====================================================
-- Houses and House Points
-- =====================================================

-- Note: Houses table creates in 15, has tenant_id.
DROP POLICY IF EXISTS "houses_tenant_select" ON houses;
CREATE POLICY "houses_tenant_select" ON houses
FOR SELECT TO authenticated
USING (public.user_has_tenant_access(tenant_id));

DROP POLICY IF EXISTS "houses_tenant_insert" ON houses;
CREATE POLICY "houses_tenant_insert" ON houses
FOR INSERT TO authenticated
WITH CHECK (public.user_has_tenant_access(tenant_id));

DROP POLICY IF EXISTS "houses_tenant_update" ON houses;
CREATE POLICY "houses_tenant_update" ON houses
FOR UPDATE TO authenticated
USING (public.user_has_tenant_access(tenant_id));

DROP POLICY IF EXISTS "houses_tenant_delete" ON houses;
CREATE POLICY "houses_tenant_delete" ON houses
FOR DELETE TO authenticated
USING (public.user_has_tenant_access(tenant_id));

DROP POLICY IF EXISTS "house_points_tenant_select" ON house_points;
CREATE POLICY "house_points_tenant_select" ON house_points
FOR SELECT TO authenticated
USING (public.user_has_tenant_access(tenant_id));

DROP POLICY IF EXISTS "house_points_tenant_insert" ON house_points;
CREATE POLICY "house_points_tenant_insert" ON house_points
FOR INSERT TO authenticated
WITH CHECK (public.user_has_tenant_access(tenant_id));

-- =====================================================
-- TVET - Attachment Logbooks
-- =====================================================
-- Has tenant_id (checked in file 10)

DROP POLICY IF EXISTS "attachment_logbooks_tenant_select" ON attachment_logbooks;
CREATE POLICY "attachment_logbooks_tenant_select" ON attachment_logbooks
FOR SELECT TO authenticated
USING (public.user_has_tenant_access(tenant_id));

DROP POLICY IF EXISTS "attachment_logbooks_tenant_insert" ON attachment_logbooks;
CREATE POLICY "attachment_logbooks_tenant_insert" ON attachment_logbooks
FOR INSERT TO authenticated
WITH CHECK (public.user_has_tenant_access(tenant_id));

DROP POLICY IF EXISTS "attachment_logbooks_tenant_update" ON attachment_logbooks;
CREATE POLICY "attachment_logbooks_tenant_update" ON attachment_logbooks
FOR UPDATE TO authenticated
USING (public.user_has_tenant_access(tenant_id));

-- =====================================================
-- Transport - Route Stops
-- =====================================================
-- Lacks tenant_id, uses parent route_id -> transport_routes.tenant_id

DROP POLICY IF EXISTS "route_stops_tenant_select" ON route_stops;
CREATE POLICY "route_stops_tenant_select" ON route_stops
FOR SELECT TO authenticated
USING (
    public.user_has_tenant_access((
        SELECT tenant_id FROM transport_routes WHERE id = route_stops.route_id
    ))
);

DROP POLICY IF EXISTS "route_stops_tenant_insert" ON route_stops;
CREATE POLICY "route_stops_tenant_insert" ON route_stops
FOR INSERT TO authenticated
WITH CHECK (
    public.user_has_tenant_access((
        SELECT tenant_id FROM transport_routes WHERE id = route_id
    ))
);

DROP POLICY IF EXISTS "route_stops_tenant_update" ON route_stops;
CREATE POLICY "route_stops_tenant_update" ON route_stops
FOR UPDATE TO authenticated
USING (
    public.user_has_tenant_access((
        SELECT tenant_id FROM transport_routes WHERE id = route_stops.route_id
    ))
);

DROP POLICY IF EXISTS "route_stops_tenant_delete" ON route_stops;
CREATE POLICY "route_stops_tenant_delete" ON route_stops
FOR DELETE TO authenticated
USING (
    public.user_has_tenant_access((
        SELECT tenant_id FROM transport_routes WHERE id = route_stops.route_id
    ))
);

-- =====================================================
-- Alumni
-- =====================================================

DROP POLICY IF EXISTS "alumni_tenant_select" ON alumni;
CREATE POLICY "alumni_tenant_select" ON alumni
FOR SELECT TO authenticated
USING (public.user_has_tenant_access(tenant_id));

DROP POLICY IF EXISTS "alumni_tenant_insert" ON alumni;
CREATE POLICY "alumni_tenant_insert" ON alumni
FOR INSERT TO authenticated
WITH CHECK (public.user_has_tenant_access(tenant_id));

DROP POLICY IF EXISTS "alumni_tenant_update" ON alumni;
CREATE POLICY "alumni_tenant_update" ON alumni
FOR UPDATE TO authenticated
USING (public.user_has_tenant_access(tenant_id));

-- Alumni Employment (Lacks tenant_id, uses parent alumni_id)
DROP POLICY IF EXISTS "alumni_employment_tenant_select" ON alumni_employment;
CREATE POLICY "alumni_employment_tenant_select" ON alumni_employment
FOR SELECT TO authenticated
USING (
    public.user_has_tenant_access((
        SELECT tenant_id FROM alumni WHERE id = alumni_employment.alumni_id
    ))
);

DROP POLICY IF EXISTS "alumni_employment_tenant_insert" ON alumni_employment;
CREATE POLICY "alumni_employment_tenant_insert" ON alumni_employment
FOR INSERT TO authenticated
WITH CHECK (
    public.user_has_tenant_access((
        SELECT tenant_id FROM alumni WHERE id = alumni_id
    ))
);

-- =====================================================
-- Departments
-- =====================================================

DROP POLICY IF EXISTS "departments_tenant_select" ON departments;
CREATE POLICY "departments_tenant_select" ON departments
FOR SELECT TO authenticated
USING (public.user_has_tenant_access(tenant_id));

DROP POLICY IF EXISTS "departments_tenant_insert" ON departments;
CREATE POLICY "departments_tenant_insert" ON departments
FOR INSERT TO authenticated
WITH CHECK (public.user_has_tenant_access(tenant_id));

DROP POLICY IF EXISTS "departments_tenant_update" ON departments;
CREATE POLICY "departments_tenant_update" ON departments
FOR UPDATE TO authenticated
USING (public.user_has_tenant_access(tenant_id));

-- =====================================================
-- Leave Management
-- =====================================================
-- Skipped (tables do not exist)

-- =====================================================
-- Country Presets (Read-Only for everyone)
-- =====================================================

DROP POLICY IF EXISTS "country_presets_select_all" ON country_presets;
CREATE POLICY "country_presets_select_all" ON country_presets
FOR SELECT TO authenticated
USING (true);

-- =====================================================
-- Communication
-- =====================================================

DROP POLICY IF EXISTS "message_templates_tenant_select" ON message_templates;
CREATE POLICY "message_templates_tenant_select" ON message_templates
FOR SELECT TO authenticated
USING (public.user_has_tenant_access(tenant_id));

DROP POLICY IF EXISTS "communication_logs_tenant_select" ON communication_logs;
CREATE POLICY "communication_logs_tenant_select" ON communication_logs
FOR SELECT TO authenticated
USING (public.user_has_tenant_access(tenant_id));

-- =====================================================
-- Grade Components
-- =====================================================
-- Skipped (tables do not exist)

-- =====================================================
-- Grading Systems
-- =====================================================

DROP POLICY IF EXISTS "grading_systems_tenant_select" ON grading_systems;
CREATE POLICY "grading_systems_tenant_select" ON grading_systems
FOR SELECT TO authenticated
USING (public.user_has_tenant_access(tenant_id));

-- =====================================================
-- Ensure public schema usage for all authenticated
-- =====================================================

GRANT USAGE ON SCHEMA public TO authenticated;
GRANT ALL ON ALL TABLES IN SCHEMA public TO authenticated;
GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO authenticated;

-- =====================================================
-- End of migration
-- =====================================================
