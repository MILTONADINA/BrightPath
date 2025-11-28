#!/usr/bin/env node
/**
 * Database Schema Verification Script
 * Verifies all critical tables exist based on the system specification
 */

import { readFile } from 'fs/promises';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// Critical tables required by the specification
const REQUIRED_TABLES = {
  // Multi-Tenancy & Core
  tenants: 'Top-level organization entity',
  schools: 'Individual schools within tenants',
  organizations: 'Organization management for multi-school networks',
  networks: 'Network/group management',

  // Authentication & Users
  profiles: 'User profiles linked to auth.users',
  user_roles: 'Multi-role support with capabilities',
  user_sessions: 'User session management',
  onboarding_state: 'Onboarding progress tracking',

  // Academic Structure
  academic_years: 'School years/terms',
  terms: 'Terms within academic years',
  programs: 'Educational programs',
  class_sections: 'Individual classes',
  courses: 'Subjects/courses',
  departments: 'School departments',

  // Students
  students: 'Student records',
  enrollments: 'Student-class assignments',
  enrollment_history: 'Enrollment change history',
  student_guardians: 'Student-guardian relationships',
  guardians: 'Guardian/parent information',
  households: 'Household management',
  student_documents: 'Student document management',
  student_transfers: 'Student transfer records',

  // Staff
  staff: 'Staff/teacher records',
  staff_departments: 'Staff-department assignments',
  hod_assignments: 'Head of Department assignments',

  // Attendance
  attendance_sessions: 'Attendance session records',
  attendance_records: 'Individual student attendance',
  student_attendance_summary: 'Attendance summaries',

  // Grades & Assessments
  assessments: 'Exams, tests, assignments',
  grades: 'Student grades/scores',
  grade_scale_settings: 'Grading scale configuration',
  grading_systems: 'Grading system configuration',
  grading_rubrics: 'Assessment rubrics',

  // Finance
  fee_types: 'Fee type definitions',
  fee_structures: 'Fee definitions',
  fee_profiles: 'Fee profile assignments',
  invoices: 'Student fee invoices',
  invoice_items: 'Invoice line items',
  payments: 'Payment records',
  receipts: 'Payment receipts',
  payment_schedules: 'Payment schedule management',
  payment_reconciliation: 'Payment reconciliation',

  // Communication
  communications: 'Communication records',
  communication_recipients: 'Communication recipient tracking',
  communication_templates: 'Message templates',
  communication_settings: 'Communication configuration',
  messages: 'Message records',
  message_channels: 'Message channel configuration',

  // Subscriptions & Plans
  plan_catalog: 'Plan catalog',
  plan_instances: 'Plan instance records',
  plan_templates: 'Plan templates',
  tenant_plans: 'Tenant plan assignments',
  tenant_subscription: 'Tenant subscription records',
  subscription_plans: 'Subscription plan definitions',
  subscription_invoices: 'Subscription invoices',
  subscription_payments: 'Subscription payments',

  // Features & Entitlements
  feature_catalog: 'Feature catalog',
  feature_flags: 'Feature flags',
  tenant_feature_flags: 'Tenant-specific feature flags',
  plan_entitlements: 'Plan entitlements',
  usage_counters: 'Usage tracking',
  usage_events: 'Usage event tracking',

  // Integrations
  mpesa_settings: 'M-Pesa integration settings',
  stripe_settings: 'Stripe integration settings',
  sms_settings: 'SMS integration settings',
  whatsapp_settings: 'WhatsApp integration settings',
  email_settings: 'Email integration settings',
  integration_settings: 'Generic integration settings',
  payment_gateways: 'Payment gateway configuration',

  // Library, Transport, Hostel
  library_books: 'Library book catalog',
  library_checkouts: 'Book checkout records',
  library_transactions: 'Library transaction history',
  transport_routes: 'Transport route management',
  student_transport: 'Student transport assignments',
  hostel_blocks: 'Hostel/dormitory blocks',
  hostel_rooms: 'Hostel room management',
  student_hostel: 'Student hostel assignments',

  // Clubs & Activities
  clubs: 'School clubs/societies',
  student_clubs: 'Student club memberships',
  activities: 'School activities',

  // Calendar & Events
  calendar_events: 'Calendar event records',
  calendar_event_attendees: 'Event attendees',

  // Notifications
  notifications: 'Notification records',
  notification_templates: 'Notification templates',
  notification_preferences: 'User notification preferences',

  // Audit & Security
  audit_logs: 'Audit log records',
  security_audit_log: 'Security audit logs',
  error_logs: 'Error log records',

  // System
  system_settings: 'System-wide settings',
  tenant_config: 'Tenant configuration',
  system_notifications: 'System notifications',

  // Onboarding & Invitations
  principal_invitations: 'Principal invitation records',
  principal_transfer_requests: 'Principal transfer requests',
  signup_intents: 'Signup intent tracking',

  // OTP & MFA
  otp_codes: 'OTP code records',
  otp_verifications: 'OTP verification records',
  user_mfa: 'User MFA settings',
  mfa_settings: 'MFA configuration',

  // Reports & Templates
  report_templates: 'Report template definitions',
  certificate_templates: 'Certificate template definitions',

  // Timetable
  timetable_slots: 'Timetable slot records',
  timetable_templates: 'Timetable templates',

  // Offline & PWA
  offline_sync_queue: 'Offline sync queue',
  offline_packs: 'Offline pack definitions',
};

async function checkMigrationFiles() {
  const migrationsDir = join(__dirname, '..', 'supabase', 'migrations');
  const files = [
    '20250120000000_initial_schema_core_tables.sql',
    '20250120000001_academic_financial_tables.sql',
    '20250120000002_communication_subscriptions.sql',
    '20250120000003_supporting_tables.sql',
    '20250120000004_remaining_critical_tables.sql',
    '20250120000005_integrations_payment_settings.sql',
    '20250120000006_library_transport_hostel.sql',
    '20250120000007_onboarding_user_management.sql',
    '20250120000008_plan_feature_management.sql',
    '20250120000009_additional_system_tables.sql',
    '20250120000010_fix_plan_instances.sql',
    '20250120000011_final_missing_tables.sql',
  ];

  const foundTables = new Set();

  for (const file of files) {
    try {
      const content = await readFile(join(migrationsDir, file), 'utf-8');
      // Extract table names from CREATE TABLE statements
      const tableMatches = content.matchAll(/CREATE TABLE (?:IF NOT EXISTS )?(\w+)/gi);
      for (const match of tableMatches) {
        foundTables.add(match[1].toLowerCase());
      }
    } catch (error) {
      console.error(`Error reading ${file}:`, error.message);
    }
  }

  return foundTables;
}

async function main() {
  console.log('🔍 Verifying Database Schema Against Specification...\n');

  const foundTables = await checkMigrationFiles();
  const requiredTableNames = Object.keys(REQUIRED_TABLES).map(t => t.toLowerCase());

  const missing = [];
  const found = [];

  for (const table of requiredTableNames) {
    if (foundTables.has(table)) {
      found.push(table);
    } else {
      missing.push(table);
    }
  }

  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  console.log('📊 SCHEMA VERIFICATION RESULTS');
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');

  console.log(`✅ Found: ${found.length} / ${requiredTableNames.length} required tables\n`);

  if (missing.length > 0) {
    console.log(`❌ Missing: ${missing.length} tables\n`);
    console.log('Missing Tables:');
    missing.forEach(table => {
      console.log(`   - ${table}: ${REQUIRED_TABLES[table]}`);
    });
    console.log('\n⚠️  Schema is NOT A+ quality. Missing critical tables.');
    process.exit(1);
  } else {
    console.log('✅ All required tables found in migrations!\n');
    console.log('🎉 Database schema is A+ quality and ready for production!');
    process.exit(0);
  }
}

main().catch(console.error);

