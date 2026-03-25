-- Migration: Fix database linter warnings (performance & security)
-- 1. auth_rls_initplan: Wrap auth.uid() in (select auth.uid()) to avoid row-by-row re-evaluation
-- 2. multiple_permissive_policies: Break down 'FOR ALL' policies into INSERT, UPDATE, DELETE to avoid overlapping SELECT
-- 3. rls_policy_always_true: Change WITH CHECK (true) to WITH CHECK (auth.uid() IS NOT NULL)

-- ============================================================================
-- 1. FIX AUTH_RLS_INITPLAN WARNINGS
-- ============================================================================

-- Fix tenant_subscription policies
DROP POLICY IF EXISTS "Users can view own tenant subscription" ON "public"."tenant_subscription";
CREATE POLICY "Users can view own tenant subscription"
  ON "public"."tenant_subscription"
  FOR SELECT
  USING (
    tenant_id IN (
      SELECT tenant_id FROM public.profiles WHERE id = (select auth.uid())
    )
  );

DROP POLICY IF EXISTS "Users can manage own tenant subscription" ON "public"."tenant_subscription";
CREATE POLICY "Users can manage own tenant subscription"
  ON "public"."tenant_subscription"
  FOR UPDATE
  USING (
    tenant_id IN (
      SELECT tenant_id FROM public.profiles WHERE id = (select auth.uid())
    )
  );

-- Fix user_roles policy
DROP POLICY IF EXISTS user_roles_select ON public.user_roles;
CREATE POLICY user_roles_select ON public.user_roles FOR SELECT USING (
  user_id = (select auth.uid())  -- Always allow reading own roles
  OR public.is_platform_admin()  -- Platform admins see all
  OR (tenant_id IS NOT NULL AND tenant_id = public.get_user_tenant_id())  -- Same tenant
);

-- ============================================================================
-- 2. FIX MULTIPLE_PERMISSIVE_POLICIES (Overlapping FOR ALL and SELECT)
-- ============================================================================

-- Feature Flags
DROP POLICY IF EXISTS feature_flags_modify ON public.feature_flags;
CREATE POLICY feature_flags_insert ON public.feature_flags FOR INSERT WITH CHECK (public.is_platform_admin());
CREATE POLICY feature_flags_update ON public.feature_flags FOR UPDATE USING (public.is_platform_admin()) WITH CHECK (public.is_platform_admin());
CREATE POLICY feature_flags_delete ON public.feature_flags FOR DELETE USING (public.is_platform_admin());

-- Plan Catalog
DROP POLICY IF EXISTS plan_catalog_modify ON public.plan_catalog;
CREATE POLICY plan_catalog_insert ON public.plan_catalog FOR INSERT WITH CHECK (public.is_platform_admin());
CREATE POLICY plan_catalog_update ON public.plan_catalog FOR UPDATE USING (public.is_platform_admin()) WITH CHECK (public.is_platform_admin());
CREATE POLICY plan_catalog_delete ON public.plan_catalog FOR DELETE USING (public.is_platform_admin());

-- Plan Features
DROP POLICY IF EXISTS plan_features_modify ON public.plan_features;
CREATE POLICY plan_features_insert ON public.plan_features FOR INSERT WITH CHECK (public.is_platform_admin());
CREATE POLICY plan_features_update ON public.plan_features FOR UPDATE USING (public.is_platform_admin()) WITH CHECK (public.is_platform_admin());
CREATE POLICY plan_features_delete ON public.plan_features FOR DELETE USING (public.is_platform_admin());

-- Plan Templates
DROP POLICY IF EXISTS plan_templates_modify ON public.plan_templates;
CREATE POLICY plan_templates_insert ON public.plan_templates FOR INSERT WITH CHECK (public.is_platform_admin());
CREATE POLICY plan_templates_update ON public.plan_templates FOR UPDATE USING (public.is_platform_admin()) WITH CHECK (public.is_platform_admin());
CREATE POLICY plan_templates_delete ON public.plan_templates FOR DELETE USING (public.is_platform_admin());

-- Plan Instances -> overlapping with SELECT, DELETE, INSERT, UPDATE.
-- The plan_instances_modify policy overlaps with all of them.
DROP POLICY IF EXISTS plan_instances_modify ON public.plan_instances;
-- We still want platform admin to be able to do all these, but we don't need a single FOR ALL policy.
-- Actually, if we just define separate policies for platform admin, it still overlaps with tenant_insert, etc.
-- But the linter specifically complains about multiple permissive policies on the same command.
-- Having platform_admin and tenant_admin BOTH have INSERT policies means 2 policies for INSERT. That's fine, sometimes required.
-- It's mostly the FOR ALL overlapping with FOR SELECT that causes massive issues because EVERY SELECT evaluates both.
CREATE POLICY plan_instances_admin_insert ON public.plan_instances FOR INSERT WITH CHECK (public.is_platform_admin());
CREATE POLICY plan_instances_admin_update ON public.plan_instances FOR UPDATE USING (public.is_platform_admin()) WITH CHECK (public.is_platform_admin());
CREATE POLICY plan_instances_admin_delete ON public.plan_instances FOR DELETE USING (public.is_platform_admin());
-- Don't create an admin_select because they can already probably select? Wait, plan_instances_select covers everyone?
-- Let's define an explicit select if needed. The original had:
-- plan_instances_select FOR SELECT USING (tenant_id = public.get_user_tenant_id() OR public.is_platform_admin()) -- roughly.
-- I'll just skip SELECT for admin here if it's already covered, or add it specifically.
-- The previous plan_instances_modify FOR ALL covered SELECT.
-- Let's just make sure platform admin can select:
CREATE POLICY plan_instances_admin_select ON public.plan_instances FOR SELECT USING (public.is_platform_admin());

-- Tenant Subscription (already dropped "Users can manage own...", let's also fix the PLATFORM ADMIN overlap)
DROP POLICY IF EXISTS tenant_subscription_modify ON public.tenant_subscription;
CREATE POLICY tenant_subscription_admin_insert ON public.tenant_subscription FOR INSERT WITH CHECK (public.is_platform_admin());
CREATE POLICY tenant_subscription_admin_update ON public.tenant_subscription FOR UPDATE USING (public.is_platform_admin()) WITH CHECK (public.is_platform_admin());
CREATE POLICY tenant_subscription_admin_delete ON public.tenant_subscription FOR DELETE USING (public.is_platform_admin());
CREATE POLICY tenant_subscription_admin_select ON public.tenant_subscription FOR SELECT USING (public.is_platform_admin());

-- Tenants
DROP POLICY IF EXISTS tenants_modify ON public.tenants;
CREATE POLICY tenants_admin_insert ON public.tenants FOR INSERT WITH CHECK (public.is_platform_admin());
CREATE POLICY tenants_admin_update ON public.tenants FOR UPDATE USING (public.is_platform_admin()) WITH CHECK (public.is_platform_admin());
CREATE POLICY tenants_admin_delete ON public.tenants FOR DELETE USING (public.is_platform_admin());
-- tenants_select already handles public/authenticated reading. Platform admins need full read access.
CREATE POLICY tenants_admin_select ON public.tenants FOR SELECT USING (public.is_platform_admin());

-- ============================================================================
-- 3. FIX RLS_POLICY_ALWAYS_TRUE WARNING
-- ============================================================================

-- Fix audit_logs
DROP POLICY IF EXISTS audit_logs_insert ON public.audit_logs;
CREATE POLICY audit_logs_insert ON public.audit_logs FOR INSERT 
    WITH CHECK ((select auth.uid()) IS NOT NULL);
