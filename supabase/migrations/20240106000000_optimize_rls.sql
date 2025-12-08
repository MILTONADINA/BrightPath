-- ============================================================================
-- RLS Optimization Migration
-- 1. Drops generic 'tenant_isolation' policies (duplicates)
-- 2. Optimizes 'auth.uid()' calls with '(select auth.uid())' for caching
-- ============================================================================

-- 1. Drop duplicate "tenant_isolation" policies
-- This generic policy is often redundant with table-specific policies like "audit_logs_tenant_isolation"
DO $$
DECLARE
    r RECORD;
BEGIN
    FOR r IN
        SELECT tablename
        FROM pg_tables
        WHERE schemaname = 'public'
    LOOP
        -- Check if policy exists and drop it
        IF EXISTS (
            SELECT 1
            FROM pg_policies
            WHERE schemaname = 'public'
            AND tablename = r.tablename
            AND policyname = 'tenant_isolation'
        ) THEN
            EXECUTE format('DROP POLICY "tenant_isolation" ON %I.%I', 'public', r.tablename);
        END IF;
    END LOOP;
END $$;


-- 2. Optimize User Isolation Policies (auth.uid() -> (select auth.uid()))
-- Usage: USING (user_id = (select auth.uid()))

DROP POLICY IF EXISTS "accessibility_preferences_user_isolation" ON "accessibility_preferences";
CREATE POLICY "accessibility_preferences_user_isolation" ON "accessibility_preferences"
  USING (user_id = (select auth.uid()));

DROP POLICY IF EXISTS "user_accessibility_preferences_user_isolation" ON "user_accessibility_preferences";
CREATE POLICY "user_accessibility_preferences_user_isolation" ON "user_accessibility_preferences"
  USING (user_id = (select auth.uid()));

DROP POLICY IF EXISTS "user_locale_preferences_user_isolation" ON "user_locale_preferences";
CREATE POLICY "user_locale_preferences_user_isolation" ON "user_locale_preferences"
  USING (user_id = (select auth.uid()));

DROP POLICY IF EXISTS "notification_preferences_user_isolation" ON "notification_preferences";
CREATE POLICY "notification_preferences_user_isolation" ON "notification_preferences"
  USING (user_id = (select auth.uid()));

DROP POLICY IF EXISTS "reauth_sessions_user_isolation" ON "reauth_sessions";
CREATE POLICY "reauth_sessions_user_isolation" ON "reauth_sessions"
  USING (user_id = (select auth.uid()));

DROP POLICY IF EXISTS "network_users_user_isolation" ON "network_users";
CREATE POLICY "network_users_user_isolation" ON "network_users"
  USING (user_id = (select auth.uid()));

DROP POLICY IF EXISTS "org_users_user_isolation" ON "org_users";
CREATE POLICY "org_users_user_isolation" ON "org_users"
  USING (user_id = (select auth.uid()));

DROP POLICY IF EXISTS "consents_user_isolation" ON "consents";
CREATE POLICY "consents_user_isolation" ON "consents"
  USING (user_id = (select auth.uid()));

DROP POLICY IF EXISTS "user_mfa_user_isolation" ON "user_mfa";
CREATE POLICY "user_mfa_user_isolation" ON "user_mfa"
  USING (user_id = (select auth.uid()));

DROP POLICY IF EXISTS "username_identities_user_isolation" ON "username_identities";
CREATE POLICY "username_identities_user_isolation" ON "username_identities"
  USING (user_id = (select auth.uid()));

DROP POLICY IF EXISTS "user_schools_user_isolation" ON "user_schools";
CREATE POLICY "user_schools_user_isolation" ON "user_schools"
  USING (user_id = (select auth.uid()));

DROP POLICY IF EXISTS "profiles_user_isolation" ON "profiles";
CREATE POLICY "profiles_user_isolation" ON "profiles"
  USING (id = (select auth.uid())); -- profiles.id IS the user_id

DROP POLICY IF EXISTS "user_roles_user_isolation" ON "user_roles";
CREATE POLICY "user_roles_user_isolation" ON "user_roles"
  USING (user_id = (select auth.uid()));

DROP POLICY IF EXISTS "platform_admins_user_isolation" ON "platform_admins";
CREATE POLICY "platform_admins_user_isolation" ON "platform_admins"
  USING (id = (select auth.uid())); -- platform_admins.id IS the user_id

DROP POLICY IF EXISTS "user_identity_user_isolation" ON "user_identity";
CREATE POLICY "user_identity_user_isolation" ON "user_identity"
  USING (user_id = (select auth.uid()));


-- 3. Optimize Auth Read Policies (auth.uid() IS NOT NULL -> (select auth.uid()) IS NOT NULL)

DROP POLICY IF EXISTS "plan_templates_auth_read" ON "plan_templates";
CREATE POLICY "plan_templates_auth_read" ON "plan_templates"
  FOR SELECT TO authenticated USING ((select auth.uid()) IS NOT NULL);

DROP POLICY IF EXISTS "subscription_plans_auth_read" ON "subscription_plans";
CREATE POLICY "subscription_plans_auth_read" ON "subscription_plans"
  FOR SELECT TO authenticated USING ((select auth.uid()) IS NOT NULL);

DROP POLICY IF EXISTS "pricing_tiers_auth_read" ON "pricing_tiers";
CREATE POLICY "pricing_tiers_auth_read" ON "pricing_tiers"
  FOR SELECT TO authenticated USING ((select auth.uid()) IS NOT NULL);

DROP POLICY IF EXISTS "pricing_rules_auth_read" ON "pricing_rules";
CREATE POLICY "pricing_rules_auth_read" ON "pricing_rules"
  FOR SELECT TO authenticated USING ((select auth.uid()) IS NOT NULL);

DROP POLICY IF EXISTS "supported_locales_auth_read" ON "supported_locales";
CREATE POLICY "supported_locales_auth_read" ON "supported_locales"
  FOR SELECT TO authenticated USING ((select auth.uid()) IS NOT NULL);

DROP POLICY IF EXISTS "country_presets_auth_read" ON "country_presets";
CREATE POLICY "country_presets_auth_read" ON "country_presets"
  FOR SELECT TO authenticated USING ((select auth.uid()) IS NOT NULL);

DROP POLICY IF EXISTS "country_calendar_settings_auth_read" ON "country_calendar_settings";
CREATE POLICY "country_calendar_settings_auth_read" ON "country_calendar_settings"
  FOR SELECT TO authenticated USING ((select auth.uid()) IS NOT NULL);

DROP POLICY IF EXISTS "networks_auth_read" ON "networks";
CREATE POLICY "networks_auth_read" ON "networks"
  FOR SELECT TO authenticated USING ((select auth.uid()) IS NOT NULL);

DROP POLICY IF EXISTS "addon_catalog_auth_read" ON "addon_catalog";
CREATE POLICY "addon_catalog_auth_read" ON "addon_catalog"
  FOR SELECT TO authenticated USING ((select auth.uid()) IS NOT NULL);

DROP POLICY IF EXISTS "feature_catalog_auth_read" ON "feature_catalog";
CREATE POLICY "feature_catalog_auth_read" ON "feature_catalog"
  FOR SELECT TO authenticated USING ((select auth.uid()) IS NOT NULL);

DROP POLICY IF EXISTS "feature_flags_auth_read" ON "feature_flags";
CREATE POLICY "feature_flags_auth_read" ON "feature_flags"
  FOR SELECT TO authenticated USING ((select auth.uid()) IS NOT NULL);

DROP POLICY IF EXISTS "feature_levels_auth_read" ON "feature_levels";
CREATE POLICY "feature_levels_auth_read" ON "feature_levels"
  FOR SELECT TO authenticated USING ((select auth.uid()) IS NOT NULL);

DROP POLICY IF EXISTS "parameter_catalog_auth_read" ON "parameter_catalog";
CREATE POLICY "parameter_catalog_auth_read" ON "parameter_catalog"
  FOR SELECT TO authenticated USING ((select auth.uid()) IS NOT NULL);

DROP POLICY IF EXISTS "plan_catalog_auth_read" ON "plan_catalog";
CREATE POLICY "plan_catalog_auth_read" ON "plan_catalog"
  FOR SELECT TO authenticated USING ((select auth.uid()) IS NOT NULL);

DROP POLICY IF EXISTS "plan_definitions_auth_read" ON "plan_definitions";
CREATE POLICY "plan_definitions_auth_read" ON "plan_definitions"
  FOR SELECT TO authenticated USING ((select auth.uid()) IS NOT NULL);

DROP POLICY IF EXISTS "plan_features_auth_read" ON "plan_features";
CREATE POLICY "plan_features_auth_read" ON "plan_features"
  FOR SELECT TO authenticated USING ((select auth.uid()) IS NOT NULL);


-- 4. Optimize Logic-Based Policies using auth.uid()

DROP POLICY IF EXISTS "subscription_invoices_org_isolation" ON "subscription_invoices";
CREATE POLICY "subscription_invoices_org_isolation" ON "subscription_invoices"
  USING (organization_id IN (
    SELECT organization_id FROM user_roles WHERE user_id = (select auth.uid())
  ));

DROP POLICY IF EXISTS "organization_billing_contacts_org_isolation" ON "organization_billing_contacts";
CREATE POLICY "organization_billing_contacts_org_isolation" ON "organization_billing_contacts"
  USING (organization_id IN (
    SELECT organization_id FROM user_roles WHERE user_id = (select auth.uid())
  ));
