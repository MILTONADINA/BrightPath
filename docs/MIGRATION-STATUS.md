# Database Migration Status

## Overview

This document tracks the database migration creation and application status for BrightPath / SchoolHub Africa.

**Total Tables Expected**: 146+ (based on types.ts, actually 245+ table definitions found)

**Migrations Created**: 4 comprehensive migration files

**Status**: IN PROGRESS - Core infrastructure created, remaining tables to be added

---

## Migrations Created

### ✅ Migration 1: Core Infrastructure (20250120000000_initial_schema_core_tables.sql)
**Status**: Created

**Tables Created**:
- `tenants` - Top-level organization entity
- `schools` - Individual schools within tenants
- `profiles` - User profiles linked to auth.users
- `user_roles` - Multi-role support
- `academic_years` - School years/terms
- `programs` - Educational programs (Primary, Secondary, etc.)
- `terms` - Terms within academic years
- `departments` - School departments
- `courses` - Subjects/courses
- `class_sections` - Individual classes
- `students` - Student records
- `enrollments` - Student-class assignments
- `staff` - Staff/teacher records

**Enums Created**:
- `institution_level`
- `student_status`
- `tenant_tier`

**Features**:
- Basic RLS policies for tenant isolation
- Indexes for performance
- Updated_at triggers
- Foreign key constraints

---

### ✅ Migration 2: Academic & Financial (20250120000001_academic_financial_tables.sql)
**Status**: Created

**Tables Created**:
- `assessments` - Exams, tests, assignments
- `grades` - Student grades/scores
- `assessment_coverage` - Assessment tracking
- `attendance_sessions` - Attendance session records
- `attendance_records` - Individual student attendance
- `fee_structures` - Fee definitions
- `invoices` - Student fee invoices
- `payments` - Payment records
- `receipts` - Payment receipts
- `bank_accounts` - Bank account information
- `bank_transfers` - Bank transfer records

**Enums Created**:
- `assessment_status`
- `payment_method`
- `payment_status`

**Features**:
- Invoice balance auto-update trigger
- Comprehensive indexes
- RLS policies

---

### ✅ Migration 3: Communication & Subscriptions (20250120000002_communication_subscriptions.sql)
**Status**: Created

**Tables Created**:
- `communications` - Messages and notifications
- `communication_recipients` - Individual message recipients
- `communication_templates` - Message templates
- `communication_settings` - Communication configuration
- `communication_permissions` - Role-based communication permissions
- `communication_quota_usage` - Usage tracking
- `broadcast_logs` - Broadcast message logs
- `plan_catalog` - Subscription plan definitions
- `tenant_subscription` - Active subscriptions
- `usage_snapshots_daily` - Daily usage tracking
- `billing_history` - Billing event history
- `contract_overrides` - Feature overrides

**Enums Created**:
- `plan_tier`
- `subscription_status`

**Features**:
- Communication workflow support
- Subscription management
- Usage tracking

---

### ✅ Migration 4: Supporting Tables (20250120000003_supporting_tables.sql)
**Status**: Created

**Tables Created**:
- `audit_logs` - General audit trail
- `security_audit_log` - Security events
- `security_settings` - Security configuration
- `analytics_events` - Analytics tracking
- `activities` - Activity feed
- `error_logs` - Error tracking
- `calendar_events` - Calendar/school events
- `calendar_event_attendees` - Event attendees
- `calendar_event_reminders` - Event reminders
- `notifications` - User notifications
- `notification_preferences` - User notification settings
- `system_notifications` - System-wide notifications
- `timetable_slots` - Class schedule
- `timetable_templates` - Timetable templates
- `course_materials` - Course materials/files
- `course_units` - Course unit structure
- `entitlement_denials` - Feature access denial tracking
- `enrollment_history` - Enrollment change history
- `api_keys` - API key management
- `accessibility_preferences` - User accessibility settings

**Features**:
- Comprehensive audit logging
- Calendar and event management
- Notification system
- Timetable support

---

## Remaining Tables to Create

Based on the types.ts file analysis, the following tables still need to be created:

### High Priority (Core Functionality)
- `organizations` - Organization management (for multi-school networks)
- `networks` - Network/group management
- `guardians` - Guardian/parent information
- `student_guardians` - Student-guardian relationships
- `households` - Household management
- `invoices` items/details
- `fee_types` - Fee type definitions
- `fee_profiles` - Fee profile assignments
- `grade_scale_settings` - Grading scale configuration
- `grade_scale_definitions` - Grade scale definitions
- `grading_systems` - Grading system configuration
- `grading_rubrics` - Assessment rubrics
- `hod_assignments` - Head of Department assignments
- `department_delegations` - Department delegation management

### Medium Priority (Enhanced Features)
- `library_books` - Library book catalog
- `library_checkouts` - Book checkout records
- `library_transactions` - Library transaction history
- `transport_routes` - Transport route management
- `student_transport` - Student transport assignments
- `hostel_blocks` - Hostel/dormitory blocks
- `hostel_rooms` - Hostel room management
- `student_hostel` - Student hostel assignments
- `clubs` - School clubs/societies
- `student_clubs` - Student club memberships
- `scholarships` - Scholarship management
- `student_scholarships` - Student scholarship assignments
- `expenses` - Expense tracking
- `expense_categories` - Expense categories
- `payment_schedules` - Payment schedule management
- `payment_reconciliation` - Payment reconciliation

### Lower Priority (Advanced Features)
- `integrations` - Integration settings
- `integration_settings` - Integration configuration
- `integration_logs` - Integration logs
- `webhook_endpoints` - Webhook configuration
- `webhook_deliveries` - Webhook delivery tracking
- `webhook_logs` - Webhook logs
- `mpesa_settings` - M-Pesa configuration
- `stripe_settings` - Stripe configuration
- `whatsapp_settings` - WhatsApp configuration
- `sms_settings` - SMS configuration
- `email_settings` - Email configuration
- `sso_settings` - SSO configuration
- `payment_gateways` - Payment gateway settings
- `payment_webhooks` - Payment webhook events
- `payment_transactions` - Payment transaction details

### Supporting/System Tables
- `onboarding_state` - Onboarding progress
- `signup_intents` - Signup tracking
- `principal_invitations` - Principal invitation management
- `principal_transfer_requests` - Principal transfer requests
- `impersonation_sessions` - Platform admin impersonation
- `user_sessions` - User session tracking
- `reauth_sessions` - Re-authentication sessions
- `mfa_settings` - MFA configuration
- `user_mfa` - User MFA settings
- `otp_codes` - OTP code storage
- `otp_attempts` - OTP attempt tracking
- `otp_verifications` - OTP verification records
- `parent_verifications` - Parent verification
- `student_pin_verification` - Student PIN verification
- `import_history` - Import operation history
- `import_audit_log` - Import audit logs
- `import_idempotency_keys` - Import idempotency
- `import_locks` - Import locking mechanism
- `batch_operations` - Batch operation tracking
- `automation_workflows` - Workflow automation
- `workflow_executions` - Workflow execution logs
- `report_templates` - Report template definitions
- `certificate_templates` - Certificate templates
- `receipt_templates` - Receipt templates
- `invoice_templates` - Invoice templates
- `reminder_schedule` - Reminder scheduling
- `message_approvals` - Message approval workflow
- `message_channels` - Message channel configuration
- `message_deliveries` - Message delivery tracking
- `message_opt_ins` - Message opt-in management
- `messages` - Message records
- `consents` - GDPR consent management
- `email_whitelist` - Email whitelist
- `institutional_domains` - Institutional domain management
- `country_presets` - Country-specific presets
- `country_calendar_settings` - Country calendar settings
- `department_presets` - Department presets
- `admission_number_formats` - Admission number format configuration
- `admission_counters` - Admission number counters
- `student_transfers` - Student transfer records
- `student_documents` - Student document storage
- `staff_documents` - Staff document storage
- `staff_qualifications` - Staff qualifications
- `staff_departments` - Staff department assignments
- `user_schools` - User-school relationships
- `org_users` - Organization user relationships
- `network_users` - Network user relationships
- `organization_billing_contacts` - Billing contact management
- `organization_institutions` - Organization-institution relationships
- `upgrade_requests` - Plan upgrade requests
- `subscription_addons` - Subscription add-ons
- `subscription_assignments` - Subscription assignments
- `subscription_invoices` - Subscription invoices
- `subscription_line_items` - Subscription line items
- `subscription_payments` - Subscription payments
- `subscription_plans` - Subscription plan instances
- `tenant_addons` - Tenant add-on subscriptions
- `tenant_config` - Tenant configuration
- `tenant_feature_flags` - Tenant feature flags
- `tenant_feature_overrides` - Tenant feature overrides
- `tenant_plans` - Tenant plan assignments
- `plan_builder_catalog` - Plan builder catalog
- `plan_definitions` - Plan definitions
- `plan_entitlements` - Plan entitlements
- `plan_features` - Plan features
- `plan_instances` - Plan instances
- `plan_templates` - Plan templates
- `pricing_rules` - Pricing rules
- `pricing_tiers` - Pricing tiers
- `feature_catalog` - Feature catalog
- `feature_flags` - Feature flags
- `feature_levels` - Feature levels
- `parameter_catalog` - Parameter catalog
- `addon_catalog` - Add-on catalog
- `usage_counters` - Usage counters
- `usage_events` - Usage events
- `rate_limit_configs` - Rate limiting configuration
- `rate_limit_log` - Rate limit logs
- `rate_limit_usage` - Rate limit usage tracking
- `idempotency_keys` - Idempotency key management
- `deployments` - Deployment tracking
- `system_settings` - System-wide settings
- `system_health_metrics` - System health metrics
- `system_metrics` - System metrics
- `performance_metrics` - Performance metrics
- `student_attendance_summary` - Attendance summary views
- `grade_distribution` - Grade distribution data
- `grade_audits` - Grade audit trail
- `mean_score_cache` - Mean score caching
- `fee_waivers` - Fee waiver management
- `student_fees` - Student fee assignments
- `exam_papers` - Exam paper management
- `backup_logs` - Backup operation logs
- `user_locale_preferences` - User locale preferences
- `user_accessibility_preferences` - User accessibility (alternative table)
- `supported_locales` - Supported locales
- `translations` - Translation strings
- `role_descriptions` - Role descriptions
- `role_permissions` - Role permissions mapping
- `username_identities` - Username authentication
- `bank_transactions` - Bank transaction records

**Estimated Remaining**: ~200+ tables

---

## Next Steps

1. **Continue Creating Migrations**: Create additional migration files for remaining tables
2. **Apply Migrations**: Use Supabase CLI or Management API to apply all migrations
3. **Verify Schema**: Compare created schema with types.ts expectations
4. **Add RLS Policies**: Complete RLS policy implementation for all tables
5. **Add Functions**: Create database functions referenced in codebase
6. **Add Views**: Create any required database views
7. **Seed Data**: Add initial seed data if needed

---

## Migration Application

To apply these migrations:

### Option 1: Using Supabase CLI (Recommended)
```bash
# Link to project (if not already linked)
supabase link --project-ref goyccjlekcczyyjipcqx

# Apply migrations
supabase db push
```

### Option 2: Using Migration Script
```bash
# Set environment variables
export SUPABASE_PROJECT_ID=goyccjlekcczyyjipcqx
export SUPABASE_ACCESS_TOKEN=<your-access-token>

# Run migration script
node scripts/apply-migrations.js
```

### Option 3: Manual Application via Supabase Dashboard
1. Go to Supabase Dashboard → SQL Editor
2. Copy and paste each migration file content
3. Execute in order (by filename timestamp)

---

## Notes

- All migrations are idempotent (can be run multiple times safely)
- Migrations use `CREATE TABLE IF NOT EXISTS` to avoid conflicts
- RLS is enabled on all tables
- Basic tenant isolation policies are included
- Full RLS policies with role-based access will be added in subsequent migrations
- Foreign key constraints ensure referential integrity
- Indexes are created for common query patterns

---

**Last Updated**: 2025-01-20
**Status**: Core infrastructure complete, remaining tables in progress

