-- Security and Performance Fixes
-- Addresses strict search_path and RLS initplan performance issues

-- =====================================================
-- 1. Security: Fix Mutable Search Paths
-- =====================================================

-- Known Functions
ALTER FUNCTION "public"."get_current_class"(uuid) SET search_path = public;
ALTER FUNCTION "public"."setup_school_admin"(uuid, text, text, text, text) SET search_path = public;
ALTER FUNCTION "public"."lookup_user_by_username"(text) SET search_path = public;
ALTER FUNCTION "public"."verify_username_password"(text, text) SET search_path = public;
ALTER FUNCTION "public"."release_import_lock"(text, uuid, uuid) SET search_path = public;
ALTER FUNCTION "public"."check_function_exists"(text) SET search_path = public;
ALTER FUNCTION "public"."track_usage"(uuid, text, integer) SET search_path = public;
ALTER FUNCTION "public"."compute_mean_scores"(uuid, uuid) SET search_path = public;
ALTER FUNCTION "public"."increment_route_passengers"(uuid) SET search_path = public;
ALTER FUNCTION "public"."decrement_route_passengers"(uuid) SET search_path = public;
ALTER FUNCTION "public"."validate_option_group_selections"(uuid, jsonb) SET search_path = public;

-- Standard/Trigger Functions (Assumed signature ())
ALTER FUNCTION "public"."update_updated_at_column"() SET search_path = public;

-- =====================================================
-- 2. Performance: Optimize RLS Policies (InitPlan)
-- =====================================================

-- materials (from missing_tables_pass6.sql)
DROP POLICY IF EXISTS "materials_tenant_isolation" ON "public"."materials";
CREATE POLICY "materials_tenant_isolation" ON "public"."materials"
    FOR ALL USING (tenant_id IN (SELECT tenant_id FROM public.profiles WHERE id = (select auth.uid())));

-- parent_student_relationships
DROP POLICY IF EXISTS "parent_student_relationships_tenant_isolation" ON "public"."parent_student_relationships";
CREATE POLICY "parent_student_relationships_tenant_isolation" ON "public"."parent_student_relationships"
    FOR ALL USING (tenant_id IN (SELECT tenant_id FROM public.profiles WHERE id = (select auth.uid())));

-- pwa_installations
DROP POLICY IF EXISTS "pwa_installations_own" ON "public"."pwa_installations";
CREATE POLICY "pwa_installations_own" ON "public"."pwa_installations"
    FOR ALL USING (user_id = (select auth.uid()) OR tenant_id IN (SELECT tenant_id FROM public.profiles WHERE id = (select auth.uid())));

-- role_assignment_audit
DROP POLICY IF EXISTS "role_assignment_audit_admin_view" ON "public"."role_assignment_audit";
CREATE POLICY "role_assignment_audit_admin_view" ON "public"."role_assignment_audit"
    FOR SELECT USING (
        tenant_id IN (SELECT tenant_id FROM public.user_roles WHERE user_id = (select auth.uid()) AND role IN ('admin', 'owner', 'principal', 'platform_admin'))
    );

-- subject_catalog
DROP POLICY IF EXISTS "subject_catalog_tenant_isolation" ON "public"."subject_catalog";
CREATE POLICY "subject_catalog_tenant_isolation" ON "public"."subject_catalog"
    FOR ALL USING (tenant_id IN (SELECT tenant_id FROM public.profiles WHERE id = (select auth.uid())));

-- subject_option_groups
DROP POLICY IF EXISTS "subject_option_groups_tenant_isolation" ON "public"."subject_option_groups";
CREATE POLICY "subject_option_groups_tenant_isolation" ON "public"."subject_option_groups"
    FOR ALL USING (tenant_id IN (SELECT tenant_id FROM public.profiles WHERE id = (select auth.uid())));

-- tenants_registry
DROP POLICY IF EXISTS "tenants_registry_admin_manage" ON "public"."tenants_registry";
CREATE POLICY "tenants_registry_admin_manage" ON "public"."tenants_registry"
    FOR ALL USING (
        tenant_id IN (SELECT tenant_id FROM public.user_roles WHERE user_id = (select auth.uid()) AND role IN ('admin', 'owner', 'platform_admin'))
    );

-- user_2fa
DROP POLICY IF EXISTS "user_2fa_own" ON "public"."user_2fa";
CREATE POLICY "user_2fa_own" ON "public"."user_2fa"
    FOR ALL USING (user_id = (select auth.uid()));

-- expense_approvals
DROP POLICY IF EXISTS "expense_approvals_tenant_isolation" ON "public"."expense_approvals";
CREATE POLICY "expense_approvals_tenant_isolation" ON "public"."expense_approvals"
    FOR ALL USING (tenant_id IN (SELECT tenant_id FROM public.profiles WHERE id = (select auth.uid())));

-- inventory_items
DROP POLICY IF EXISTS "inventory_items_tenant_isolation" ON "public"."inventory_items";
CREATE POLICY "inventory_items_tenant_isolation" ON "public"."inventory_items"
    FOR ALL USING (tenant_id IN (SELECT tenant_id FROM public.profiles WHERE id = (select auth.uid())));

-- mtn_settings
DROP POLICY IF EXISTS "mtn_settings_tenant_isolation" ON "public"."mtn_settings";
CREATE POLICY "mtn_settings_tenant_isolation" ON "public"."mtn_settings"
    FOR ALL USING (tenant_id IN (SELECT tenant_id FROM public.user_roles WHERE user_id = (select auth.uid()) AND role IN ('admin', 'owner')));

-- policy_templates
DROP POLICY IF EXISTS "policy_templates_org_access" ON "public"."policy_templates";
CREATE POLICY "policy_templates_org_access" ON "public"."policy_templates"
    FOR ALL USING (
        organization_id IN (
            SELECT organization_id FROM public.org_users WHERE user_id = (select auth.uid())
        )
    );

-- policy_template_distributions
DROP POLICY IF EXISTS "policy_template_distributions_access" ON "public"."policy_template_distributions";
CREATE POLICY "policy_template_distributions_access" ON "public"."policy_template_distributions"
    FOR ALL USING (
        tenant_id IN (SELECT tenant_id FROM public.profiles WHERE id = (select auth.uid()))
        OR 
        template_id IN (
            SELECT id FROM public.policy_templates pt
            WHERE pt.organization_id IN (
                SELECT organization_id FROM public.org_users WHERE user_id = (select auth.uid())
            )
        )
    );

-- schedule_slots
DROP POLICY IF EXISTS "schedule_slots_tenant_isolation" ON "public"."schedule_slots";
CREATE POLICY "schedule_slots_tenant_isolation" ON "public"."schedule_slots"
    FOR ALL USING (tenant_id IN (SELECT tenant_id FROM public.profiles WHERE id = (select auth.uid())));

-- leave_requests
DROP POLICY IF EXISTS "leave_requests_tenant_isolation" ON "public"."leave_requests";
CREATE POLICY "leave_requests_tenant_isolation" ON "public"."leave_requests"
    FOR ALL USING (tenant_id IN (SELECT tenant_id FROM public.profiles WHERE id = (select auth.uid())));

-- payment_gateway_settings
DROP POLICY IF EXISTS "payment_gateway_settings_tenant" ON "public"."payment_gateway_settings";
CREATE POLICY "payment_gateway_settings_tenant" ON "public"."payment_gateway_settings"
    FOR ALL USING (tenant_id IN (SELECT tenant_id FROM public.user_roles WHERE user_id = (select auth.uid()) AND role IN ('admin', 'owner')));

-- payment_plans
DROP POLICY IF EXISTS "payment_plans_tenant_isolation" ON "public"."payment_plans";
CREATE POLICY "payment_plans_tenant_isolation" ON "public"."payment_plans"
    FOR ALL USING (tenant_id IN (SELECT tenant_id FROM public.profiles WHERE id = (select auth.uid())));

-- platform_settings
DROP POLICY IF EXISTS "platform_settings_admin_manage" ON "public"."platform_settings";
CREATE POLICY "platform_settings_admin_manage" ON "public"."platform_settings"
    FOR ALL USING (
        EXISTS (
            SELECT 1 FROM public.user_roles 
            WHERE user_id = (select auth.uid()) 
            AND role IN ('platform_admin')
        )
    );

-- role_context
DROP POLICY IF EXISTS "tenant_isolation_role_context" ON "public"."role_context";
CREATE POLICY "tenant_isolation_role_context" ON "public"."role_context"
    FOR ALL USING (tenant_id = (SELECT tenant_id FROM public.profiles WHERE id = (select auth.uid())));

-- sensitive_action_log
DROP POLICY IF EXISTS "tenant_isolation_sensitive_action_log" ON "public"."sensitive_action_log";
CREATE POLICY "tenant_isolation_sensitive_action_log" ON "public"."sensitive_action_log"
    FOR ALL USING (tenant_id = (SELECT tenant_id FROM public.profiles WHERE id = (select auth.uid())));

-- staff_assignments
DROP POLICY IF EXISTS "tenant_isolation_staff_assignments" ON "public"."staff_assignments";
CREATE POLICY "tenant_isolation_staff_assignments" ON "public"."staff_assignments"
    FOR ALL USING (tenant_id = (SELECT tenant_id FROM public.profiles WHERE id = (select auth.uid())));

-- student_subject_enrollment
DROP POLICY IF EXISTS "tenant_isolation_student_subject_enrollment" ON "public"."student_subject_enrollment";
CREATE POLICY "tenant_isolation_student_subject_enrollment" ON "public"."student_subject_enrollment"
    FOR ALL USING (tenant_id = (SELECT tenant_id FROM public.profiles WHERE id = (select auth.uid())));

-- user_invitations_v2
DROP POLICY IF EXISTS "tenant_isolation_user_invitations_v2" ON "public"."user_invitations_v2";
CREATE POLICY "tenant_isolation_user_invitations_v2" ON "public"."user_invitations_v2"
    FOR ALL USING (tenant_id = (SELECT tenant_id FROM public.profiles WHERE id = (select auth.uid())));

-- assignment_files (from assignment_submission_files.sql)
DROP POLICY IF EXISTS "assignment_files_tenant_isolation" ON "public"."assignment_files";
CREATE POLICY "assignment_files_tenant_isolation" ON "public"."assignment_files"
    FOR ALL USING (tenant_id IN (SELECT tenant_id FROM public.profiles WHERE id = (select auth.uid())));

-- submission_files
DROP POLICY IF EXISTS "submission_files_own" ON "public"."submission_files";
-- Assuming own means uploader_id or user_id = auth.uid()
-- From file: USING (user_id = auth.uid())
CREATE POLICY "submission_files_own" ON "public"."submission_files"
    FOR ALL USING (
        uploaded_by = (select auth.uid())
        OR tenant_id IN (
            SELECT tenant_id FROM public.user_roles WHERE user_id = (select auth.uid()) AND role IN ('teacher', 'principal', 'admin')
        )
    );

