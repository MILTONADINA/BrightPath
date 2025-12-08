-- ============================================================================
-- RLS Consolidation Migration
-- Resolves 'multiple_permissive_policies' warnings by merging/splitting policies
-- ============================================================================

-- Function to drop policy if exists (helper to avoid errors)
-- Note: We use DO blocks for each table to ensure we capture specific policy names

-- 1. Optimize 'profiles' (Split SELECT vs MODIFY)
-- Previous: profiles_user_isolation (ALL), profiles_view_tenant (SELECT) -> Overlap on SELECT
DO $$ 
BEGIN
    DROP POLICY IF EXISTS "profiles_user_isolation" ON "profiles";
    DROP POLICY IF EXISTS "profiles_view_tenant" ON "profiles";
    -- Also drop generic if it lingered
    DROP POLICY IF EXISTS "tenant_isolation" ON "profiles";
END $$;

CREATE POLICY "profiles_select" ON "profiles"
    FOR SELECT USING (
        id = (select auth.uid()) 
        OR 
        tenant_id = (select public.current_tenant_id())
    );

CREATE POLICY "profiles_insert" ON "profiles"
    FOR INSERT WITH CHECK (id = (select auth.uid()));

CREATE POLICY "profiles_update" ON "profiles"
    FOR UPDATE USING (id = (select auth.uid()));

CREATE POLICY "profiles_delete" ON "profiles"
    FOR DELETE USING (id = (select auth.uid()));


-- 2. Optimize 'user_roles' (Split SELECT vs MODIFY)
DO $$ 
BEGIN
    DROP POLICY IF EXISTS "user_roles_user_isolation" ON "user_roles";
    DROP POLICY IF EXISTS "user_roles_view_tenant" ON "user_roles";
END $$;

CREATE POLICY "user_roles_select" ON "user_roles"
    FOR SELECT USING (
        user_id = (select auth.uid()) 
        OR 
        tenant_id = (select public.current_tenant_id())
    );

CREATE POLICY "user_roles_insert" ON "user_roles"
    FOR INSERT WITH CHECK (user_id = (select auth.uid()));

CREATE POLICY "user_roles_update" ON "user_roles"
    FOR UPDATE USING (user_id = (select auth.uid()));

CREATE POLICY "user_roles_delete" ON "user_roles"
    FOR DELETE USING (user_id = (select auth.uid()));


-- 3. Optimize 'batch_operations' (Merge Tenant + Admin)
DO $$ 
BEGIN
    DROP POLICY IF EXISTS "batch_operations_tenant_isolation" ON "batch_operations";
    DROP POLICY IF EXISTS "batch_operations_platform_admin" ON "batch_operations";
END $$;

CREATE POLICY "batch_operations_isolation" ON "batch_operations"
    FOR ALL USING (
        tenant_id = (select public.current_tenant_id()) 
        OR 
        (select public.is_platform_admin())
    );


-- 4. Optimize 'import_audit_log' (Merge Tenant + Admin)
DO $$ 
BEGIN
    DROP POLICY IF EXISTS "import_audit_log_tenant_isolation" ON "import_audit_log";
    DROP POLICY IF EXISTS "import_audit_log_platform_admin" ON "import_audit_log";
END $$;

CREATE POLICY "import_audit_log_isolation" ON "import_audit_log"
    FOR ALL USING (
        tenant_id = (select public.current_tenant_id()) 
        OR 
        (select public.is_platform_admin())
    );


-- 5. Optimize 'import_history' (Merge Tenant + Admin)
DO $$ 
BEGIN
    DROP POLICY IF EXISTS "import_history_tenant_isolation" ON "import_history";
    DROP POLICY IF EXISTS "import_history_platform_admin" ON "import_history";
END $$;

CREATE POLICY "import_history_isolation" ON "import_history"
    FOR ALL USING (
        tenant_id = (select public.current_tenant_id()) 
        OR 
        (select public.is_platform_admin())
    );


-- 6. Optimize 'security_audit_log' (Merge Tenant + Admin)
DO $$ 
BEGIN
    DROP POLICY IF EXISTS "security_audit_log_tenant_isolation" ON "security_audit_log";
    DROP POLICY IF EXISTS "security_audit_log_platform_admin" ON "security_audit_log";
END $$;

CREATE POLICY "security_audit_log_isolation" ON "security_audit_log"
    FOR ALL USING (
        tenant_id = (select public.current_tenant_id()) 
        OR 
        (select public.is_platform_admin())
    );


-- 7. Optimize 'usage_snapshots_daily' (Merge Tenant + Admin)
DO $$ 
BEGIN
    DROP POLICY IF EXISTS "usage_snapshots_daily_tenant_isolation" ON "usage_snapshots_daily";
    DROP POLICY IF EXISTS "usage_snapshots_daily_platform_admin" ON "usage_snapshots_daily";
END $$;

CREATE POLICY "usage_snapshots_daily_isolation" ON "usage_snapshots_daily"
    FOR ALL USING (
        tenant_id = (select public.current_tenant_id()) 
        OR 
        (select public.is_platform_admin())
    );


-- 8. Optimize 'webhook_endpoints' (Merge Tenant + Admin)
DO $$ 
BEGIN
    DROP POLICY IF EXISTS "webhook_endpoints_tenant_isolation" ON "webhook_endpoints";
    DROP POLICY IF EXISTS "webhook_endpoints_platform_admin" ON "webhook_endpoints";
END $$;

CREATE POLICY "webhook_endpoints_isolation" ON "webhook_endpoints"
    FOR ALL USING (
        tenant_id = (select public.current_tenant_id()) 
        OR 
        (select public.is_platform_admin())
    );


-- 9. Optimize 'webhook_logs' (Merge Tenant + Admin)
DO $$ 
BEGIN
    DROP POLICY IF EXISTS "webhook_logs_tenant_isolation" ON "webhook_logs";
    DROP POLICY IF EXISTS "webhook_logs_platform_admin" ON "webhook_logs";
END $$;

CREATE POLICY "webhook_logs_isolation" ON "webhook_logs"
    FOR ALL USING (
        tenant_id = (select public.current_tenant_id()) 
        OR 
        (select public.is_platform_admin())
    );
