/**
 * Comprehensive fix: Remove all indexes that reference non-existent columns
 * Specifically target tenant_school composite indexes
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const migrationPath = path.join(__dirname, '../supabase/migrations/20240101000000_complete_schema.sql');
let content = fs.readFileSync(migrationPath, 'utf8');

console.log('🔧 Comprehensive fix for all index column references...\n');

// Tables that don't have school_id column
const tablesWithoutSchoolId = new Set([
  'activities',
  'impersonation_sessions',
  'addon_catalog',
  'admission_counters',
  'api_keys',
  'assessment_coverage',
  'assessments',
  'audit_logs',
  'automation_workflows',
  'backup_logs',
  'batch_operations',
  'billing_history',
  'broadcast_logs',
  'calendar_event_attendees',
  'calendar_event_reminders',
  'calendar_events',
  'certificate_templates',
  'clubs',
  'communication_permissions',
  'communication_quota_usage',
  'communication_settings',
  'communication_templates',
  'communications',
  'country_presets',
  'email_whitelist',
  'enrollment_history',
  'enrollments',
  'entitlement_denials',
  'error_logs',
  'feature_flags',
  'fee_profiles',
  'grade_books',
  'grade_entries',
  'grade_scales',
  'grade_terms',
  'grades',
  'holidays',
  'hostel_blocks',
  'hostel_rooms',
  'households',
  'import_audit_log',
  'import_history',
  'import_idempotency_keys',
  'import_locks',
  'institutional_domains',
  'integration_logs',
  'integration_settings',
  'invoice_templates',
  'invoices',
  'library_books',
  'library_checkouts',
  'library_transactions',
  'message_approvals',
  'message_channels',
  'messages',
  'mfa_settings',
  'mpesa_settings',
  'notification_preferences',
  'notifications',
  'otp_attempts',
  'parent_guardians',
  'payment_methods',
  'payment_providers',
  'payment_webhooks',
  'payments',
  'plan_catalog',
  'reports',
  'scheduled_tasks',
  'scholarships',
  'sms_settings',
  'staff',
  'student_guardians',
  'students',
  'subscription_addons',
  'subscription_assignments',
  'subscription_invoices',
  'tenant_subscription',
  'terms',
  'user_accessibility_preferences',
  'user_locale_preferences',
  'user_mfa',
  'user_sessions',
  'user_schools',
  'webhook_endpoints',
  'webhook_logs',
  'whatsapp_settings',
  'workflow_executions'
]);

let fixed = 0;

// Fix all tenant_school composite indexes
const compositeIndexPattern = /CREATE INDEX idx_(\w+)_tenant_school ON (\w+)\(tenant_id, school_id\)/g;
content = content.replace(compositeIndexPattern, (match, indexName, tableName) => {
  if (tablesWithoutSchoolId.has(tableName)) {
    console.log(`  ✅ Removing school_id from index on ${tableName} (table doesn't have school_id)`);
    fixed++;
    return `CREATE INDEX idx_${indexName}_tenant_id ON ${tableName}(tenant_id)`;
  }
  return match;
});

// Also fix any other indexes that reference school_id for tables without it
const schoolIdIndexPattern = /CREATE INDEX idx_(\w+)_school_id ON (\w+)\(school_id\)/g;
content = content.replace(schoolIdIndexPattern, (match, indexName, tableName) => {
  if (tablesWithoutSchoolId.has(tableName)) {
    console.log(`  ✅ Removing index on ${tableName}.school_id (column doesn't exist)`);
    fixed++;
    return `-- REMOVED: ${match} (school_id doesn't exist in ${tableName})`;
  }
  return match;
});

fs.writeFileSync(migrationPath, content);

console.log(`\n✅ Fixed ${fixed} indexes`);
console.log('📄 Migration updated');

