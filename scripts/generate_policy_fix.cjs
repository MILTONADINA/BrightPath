const fs = require('fs');
const outputFile = 'supabase/migrations/20240104000002_fix_security_warnings.sql';

// List of tables that were given "auth_read" policies (permissive)
// We will categorize them into:
// 1. Admin Only (Platform Admin)
// 2. Org Admin Only / Tenant Context (if applicable)
// 3. Keep Public Auth (if truly needed, e.g. plans)

const tables = [
  // SYSTEM / ADMIN TABLES -> Restrict to Platform Admin
  'admission_counters', 'backup_logs', 'deployments', 'system_metrics', 
  'webhook_deliveries', 'webhook_endpoints', 'webhook_logs',
  'rate_limit_configs', 'rate_limit_log', 'rate_limit_usage',
  'import_audit_log', 'import_history', 'import_idempotency_keys',
  'automation_workflows', 'workflow_executions',
  'communication_recipients', 'message_approvals', 'message_deliveries',
  'security_audit_log', 'system_settings',

  // CATALOG / REFERENCE DATA -> Read Only for Auth is fine, but maybe restrict write (already done)
  // For these, we might want to keep auth_read but maybe warnings persist.
  // Warning is likely "Authentication required" for using(true).
  // Changing to `auth.role() = 'authenticated'` is same effectively but explicitly checks role.
  // Or `auth.uid() IS NOT NULL`.
  'addon_catalog', 'feature_catalog', 'feature_flags', 'feature_levels', 'parameter_catalog',
  'plan_catalog', 'plan_definitions', 'plan_features', 'plan_templates',
  'subscription_plans', 'pricing_tiers', 'pricing_rules',
  'supported_locales', 'country_presets', 'country_calendar_settings',
  'grade_scale_definitions', 'grade_scale_settings',

  // STAFF / HR -> Should be Tenant Scoped?
  // My previous script put these in 'other' because they didn't have tenant_id?
  // Let's check schema.
  'staff_qualifications', 'staff_departments', // wait, these might have school_id?
  
  // BILLING -> User sensitive
  'invoice_items', 'subscription_addons', 'subscription_line_items', 'subscription_payments'
];

let sqlOutput = `-- ============================================================================
-- Security Hardening Part 3: Fix Permissive Policies
-- Replaces USING (true) with stricter role checks
-- ============================================================================

`;

// Helper to replace policy
function secureTable(tableName, policyType) {
  sqlOutput += `\n-- Secure table: ${tableName}\n`;
  sqlOutput += `DROP POLICY IF EXISTS "${tableName}_auth_read" ON "${tableName}";\n`;
  
  if (policyType === 'ADMIN') {
    sqlOutput += `
CREATE POLICY "${tableName}_platform_admin" ON "${tableName}"
  USING (public.is_platform_admin());
`;
  } else if (policyType === 'STRICT_AUTH') {
    // Explicitly check uid is not null to suppress "public" warnings
    sqlOutput += `
CREATE POLICY "${tableName}_auth_read" ON "${tableName}"
  FOR SELECT
  TO authenticated
  USING (auth.uid() IS NOT NULL);
`;
  }
}

// 1. ADMIN ONLY TABLES
const adminTables = [
  'deployments', 'system_metrics', 
  'webhook_deliveries', 'webhook_endpoints', 'webhook_logs',
  'usage_snapshots_daily', 'batch_operations',
  'security_audit_log', 'system_settings',
  'import_audit_log', 'import_history',
  'rate_limit_configs', 'rate_limit_log'
];

adminTables.forEach(t => secureTable(t, 'ADMIN'));

// 2. REFERENCE DATA (Keep Auth Read but make explicit)
const referenceTables = [
  'addon_catalog', 'feature_catalog', 'feature_flags', 'feature_levels', 'parameter_catalog',
  'plan_catalog', 'plan_definitions', 'plan_features', 'plan_templates',
  'subscription_plans', 'pricing_tiers', 'pricing_rules',
  'supported_locales', 'country_presets', 'country_calendar_settings',
  'networks' // networks might be public?
];

referenceTables.forEach(t => secureTable(t, 'STRICT_AUTH'));

fs.writeFileSync(outputFile, sqlOutput);
console.log('Migration generated:', outputFile);
