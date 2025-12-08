-- ============================================================================
-- Security Hardening Part 3: Fix Permissive Policies
-- Replaces USING (true) with stricter role checks
-- ============================================================================


-- Secure table: deployments
DROP POLICY IF EXISTS "deployments_auth_read" ON "deployments";

CREATE POLICY "deployments_platform_admin" ON "deployments"
  USING (public.is_platform_admin());

-- Secure table: system_metrics
DROP POLICY IF EXISTS "system_metrics_auth_read" ON "system_metrics";

CREATE POLICY "system_metrics_platform_admin" ON "system_metrics"
  USING (public.is_platform_admin());

-- Secure table: webhook_deliveries
DROP POLICY IF EXISTS "webhook_deliveries_auth_read" ON "webhook_deliveries";

CREATE POLICY "webhook_deliveries_platform_admin" ON "webhook_deliveries"
  USING (public.is_platform_admin());

-- Secure table: webhook_endpoints
DROP POLICY IF EXISTS "webhook_endpoints_auth_read" ON "webhook_endpoints";

CREATE POLICY "webhook_endpoints_platform_admin" ON "webhook_endpoints"
  USING (public.is_platform_admin());

-- Secure table: webhook_logs
DROP POLICY IF EXISTS "webhook_logs_auth_read" ON "webhook_logs";

CREATE POLICY "webhook_logs_platform_admin" ON "webhook_logs"
  USING (public.is_platform_admin());

-- Secure table: usage_snapshots_daily
DROP POLICY IF EXISTS "usage_snapshots_daily_auth_read" ON "usage_snapshots_daily";

CREATE POLICY "usage_snapshots_daily_platform_admin" ON "usage_snapshots_daily"
  USING (public.is_platform_admin());

-- Secure table: batch_operations
DROP POLICY IF EXISTS "batch_operations_auth_read" ON "batch_operations";

CREATE POLICY "batch_operations_platform_admin" ON "batch_operations"
  USING (public.is_platform_admin());

-- Secure table: security_audit_log
DROP POLICY IF EXISTS "security_audit_log_auth_read" ON "security_audit_log";

CREATE POLICY "security_audit_log_platform_admin" ON "security_audit_log"
  USING (public.is_platform_admin());

-- Secure table: system_settings
DROP POLICY IF EXISTS "system_settings_auth_read" ON "system_settings";

CREATE POLICY "system_settings_platform_admin" ON "system_settings"
  USING (public.is_platform_admin());

-- Secure table: import_audit_log
DROP POLICY IF EXISTS "import_audit_log_auth_read" ON "import_audit_log";

CREATE POLICY "import_audit_log_platform_admin" ON "import_audit_log"
  USING (public.is_platform_admin());

-- Secure table: import_history
DROP POLICY IF EXISTS "import_history_auth_read" ON "import_history";

CREATE POLICY "import_history_platform_admin" ON "import_history"
  USING (public.is_platform_admin());

-- Secure table: rate_limit_configs
DROP POLICY IF EXISTS "rate_limit_configs_auth_read" ON "rate_limit_configs";

CREATE POLICY "rate_limit_configs_platform_admin" ON "rate_limit_configs"
  USING (public.is_platform_admin());

-- Secure table: rate_limit_log
DROP POLICY IF EXISTS "rate_limit_log_auth_read" ON "rate_limit_log";

CREATE POLICY "rate_limit_log_platform_admin" ON "rate_limit_log"
  USING (public.is_platform_admin());

-- Secure table: addon_catalog
DROP POLICY IF EXISTS "addon_catalog_auth_read" ON "addon_catalog";

CREATE POLICY "addon_catalog_auth_read" ON "addon_catalog"
  FOR SELECT
  TO authenticated
  USING (auth.uid() IS NOT NULL);

-- Secure table: feature_catalog
DROP POLICY IF EXISTS "feature_catalog_auth_read" ON "feature_catalog";

CREATE POLICY "feature_catalog_auth_read" ON "feature_catalog"
  FOR SELECT
  TO authenticated
  USING (auth.uid() IS NOT NULL);

-- Secure table: feature_flags
DROP POLICY IF EXISTS "feature_flags_auth_read" ON "feature_flags";

CREATE POLICY "feature_flags_auth_read" ON "feature_flags"
  FOR SELECT
  TO authenticated
  USING (auth.uid() IS NOT NULL);

-- Secure table: feature_levels
DROP POLICY IF EXISTS "feature_levels_auth_read" ON "feature_levels";

CREATE POLICY "feature_levels_auth_read" ON "feature_levels"
  FOR SELECT
  TO authenticated
  USING (auth.uid() IS NOT NULL);

-- Secure table: parameter_catalog
DROP POLICY IF EXISTS "parameter_catalog_auth_read" ON "parameter_catalog";

CREATE POLICY "parameter_catalog_auth_read" ON "parameter_catalog"
  FOR SELECT
  TO authenticated
  USING (auth.uid() IS NOT NULL);

-- Secure table: plan_catalog
DROP POLICY IF EXISTS "plan_catalog_auth_read" ON "plan_catalog";

CREATE POLICY "plan_catalog_auth_read" ON "plan_catalog"
  FOR SELECT
  TO authenticated
  USING (auth.uid() IS NOT NULL);

-- Secure table: plan_definitions
DROP POLICY IF EXISTS "plan_definitions_auth_read" ON "plan_definitions";

CREATE POLICY "plan_definitions_auth_read" ON "plan_definitions"
  FOR SELECT
  TO authenticated
  USING (auth.uid() IS NOT NULL);

-- Secure table: plan_features
DROP POLICY IF EXISTS "plan_features_auth_read" ON "plan_features";

CREATE POLICY "plan_features_auth_read" ON "plan_features"
  FOR SELECT
  TO authenticated
  USING (auth.uid() IS NOT NULL);

-- Secure table: plan_templates
DROP POLICY IF EXISTS "plan_templates_auth_read" ON "plan_templates";

CREATE POLICY "plan_templates_auth_read" ON "plan_templates"
  FOR SELECT
  TO authenticated
  USING (auth.uid() IS NOT NULL);

-- Secure table: subscription_plans
DROP POLICY IF EXISTS "subscription_plans_auth_read" ON "subscription_plans";

CREATE POLICY "subscription_plans_auth_read" ON "subscription_plans"
  FOR SELECT
  TO authenticated
  USING (auth.uid() IS NOT NULL);

-- Secure table: pricing_tiers
DROP POLICY IF EXISTS "pricing_tiers_auth_read" ON "pricing_tiers";

CREATE POLICY "pricing_tiers_auth_read" ON "pricing_tiers"
  FOR SELECT
  TO authenticated
  USING (auth.uid() IS NOT NULL);

-- Secure table: pricing_rules
DROP POLICY IF EXISTS "pricing_rules_auth_read" ON "pricing_rules";

CREATE POLICY "pricing_rules_auth_read" ON "pricing_rules"
  FOR SELECT
  TO authenticated
  USING (auth.uid() IS NOT NULL);

-- Secure table: supported_locales
DROP POLICY IF EXISTS "supported_locales_auth_read" ON "supported_locales";

CREATE POLICY "supported_locales_auth_read" ON "supported_locales"
  FOR SELECT
  TO authenticated
  USING (auth.uid() IS NOT NULL);

-- Secure table: country_presets
DROP POLICY IF EXISTS "country_presets_auth_read" ON "country_presets";

CREATE POLICY "country_presets_auth_read" ON "country_presets"
  FOR SELECT
  TO authenticated
  USING (auth.uid() IS NOT NULL);

-- Secure table: country_calendar_settings
DROP POLICY IF EXISTS "country_calendar_settings_auth_read" ON "country_calendar_settings";

CREATE POLICY "country_calendar_settings_auth_read" ON "country_calendar_settings"
  FOR SELECT
  TO authenticated
  USING (auth.uid() IS NOT NULL);

-- Secure table: networks
DROP POLICY IF EXISTS "networks_auth_read" ON "networks";

CREATE POLICY "networks_auth_read" ON "networks"
  FOR SELECT
  TO authenticated
  USING (auth.uid() IS NOT NULL);
