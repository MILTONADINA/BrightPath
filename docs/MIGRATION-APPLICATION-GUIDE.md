# Migration Application Guide

## Overview

This document provides instructions for applying all database migrations to the Supabase database for BrightPath / SchoolHub Africa.

## Migration Files Created

The following 9 migration files have been created in `supabase/migrations/`:

1. **20250120000000_initial_schema_core_tables.sql**
   - Core tables: tenants, schools, profiles, user_roles, academic_years, programs, class_sections, courses, students, enrollments, staff, departments, terms
   - Foundation for multi-tenancy and authentication

2. **20250120000001_academic_financial_tables.sql**
   - Academic: assessments, grades, attendance_sessions, attendance_records
   - Financial: fee_types, fee_structures, invoices, invoice_items, payments, receipts

3. **20250120000002_communication_subscriptions.sql**
   - Communication: communications, communication_recipients, communication_templates, communication_settings
   - Subscriptions: plan_templates, plan_instances, subscription_plans, subscription_invoices, subscription_payments

4. **20250120000003_supporting_tables.sql**
   - Audit logs, security, notifications, calendar events, timetable, API keys, integrations, bank accounts, batch operations, import/export, automation workflows, feature catalog, plan builder, pricing, translations, error logs, system metrics, rate limiting, reauth sessions, security settings, signup intents, user preferences, MFA, username identities, webhooks, consents, messages, networks, offline packs, organizations, OTP, parent verifications, payment gateways, performance metrics, principal invitations, student attendance summary, student fees, student transfers, student transport, tenant config, tenant subscription, user schools

5. **20250120000004_remaining_critical_tables.sql**
   - Clubs, course_materials, course_units, department_delegations, department_presets, exam_papers, expense_categories, expenses, fee_profiles, fee_waivers, grade_audits, grade_distribution, grade_scale_definitions, grade_scale_settings, grading_rubrics, grading_systems, guardians, hod_assignments, hostel_blocks, hostel_rooms, households, institutional_domains, integration_logs, library_books, library_checkouts, library_transactions, mean_score_cache

6. **20250120000005_integrations_payment_settings.sql**
   - Payment gateways, M-Pesa settings, Stripe settings, payment webhooks, payment transactions, payment reconciliation, payment schedules
   - SMS settings, WhatsApp settings, email settings, email whitelist
   - Integration settings, integration logs, SSO settings

7. **20250120000006_library_transport_hostel.sql**
   - Library: library_books, library_checkouts, library_transactions
   - Transport: transport_routes, student_transport
   - Hostel: hostel_blocks, hostel_rooms, student_hostel
   - Clubs: clubs, student_clubs
   - Scholarships: scholarships, student_scholarships

8. **20250120000007_onboarding_user_management.sql**
   - Onboarding: onboarding_state, signup_intents, principal_invitations, principal_transfer_requests
   - Authentication: otp_codes, otp_attempts, otp_verifications, mfa_settings, user_mfa, user_sessions, reauth_sessions, impersonation_sessions, username_identities
   - Verification: parent_verifications, student_pin_verification

9. **20250120000008_plan_feature_management.sql**
   - Plans: plan_catalog, plan_features, feature_catalog, feature_levels, feature_flags, feature_overrides
   - Tenant plans: tenant_plans, tenant_config, tenant_feature_flags, tenant_feature_overrides, tenant_addons
   - Plan builder: plan_builder_catalog, plan_definitions, plan_entitlements, contract_overrides
   - Usage: usage_events, usage_counters, usage_snapshots_daily, upgrade_requests

10. **20250120000009_additional_system_tables.sql**
    - Reports: report_templates, certificate_templates
    - Activities: activities
    - Admissions: admission_counters, admission_number_formats
    - Analytics: analytics_events, performance_metrics
    - Staff: staff_departments, staff_documents, staff_qualifications
    - Students: student_documents, student_transfers, enrollment_history
    - Households: households, guardians, student_guardians

## How to Apply Migrations

### Option 1: Using Supabase Management API (Recommended)

1. **Get your Supabase Access Token:**
   - Go to https://supabase.com/dashboard
   - Navigate to Settings → API
   - Copy your "Access Token" (not the anon key)

2. **Set environment variable:**
   ```bash
   # Windows (CMD)
   set SUPABASE_ACCESS_TOKEN=your-token-here

   # Windows (PowerShell)
   $env:SUPABASE_ACCESS_TOKEN="your-token-here"

   # Linux/Mac
   export SUPABASE_ACCESS_TOKEN="your-token-here"
   ```

3. **Run the application script:**
   ```bash
   node scripts/apply-all-migrations-via-api.js
   ```

### Option 2: Using Supabase CLI

1. **Link your project:**
   ```bash
   supabase link --project-ref goyccjlekcczyyjipcqx
   ```
   (You'll be prompted for your database password)

2. **Push migrations:**
   ```bash
   supabase db push
   ```

### Option 3: Manual Application via Supabase Dashboard

1. Go to https://supabase.com/dashboard
2. Select your project
3. Navigate to SQL Editor
4. For each migration file in order:
   - Open the file from `supabase/migrations/`
   - Copy the entire SQL content
   - Paste into SQL Editor
   - Click "Run"

**Important:** Apply migrations in the order listed above (alphabetical/numerical order).

## Verification

After applying migrations, verify:

1. **Check migration status:**
   ```bash
   supabase migration list
   ```

2. **Verify tables exist:**
   - Go to Supabase Dashboard → Table Editor
   - Check that all expected tables are present

3. **Test RLS policies:**
   - Ensure Row Level Security is enabled on tenant-scoped tables
   - Test that users can only access their tenant's data

## Troubleshooting

### Migration Already Applied
If you see "already exists" errors:
- This is normal for idempotent migrations
- The script will continue with other migrations
- Check the summary at the end

### Authentication Errors
- Verify your access token is correct
- Ensure token has "Project Admin" or "Database Admin" permissions
- Regenerate token if needed

### Foreign Key Errors
- Ensure migrations are applied in order
- Check that referenced tables exist before creating foreign keys

### RLS Policy Errors
- Some policies may need adjustment based on your auth setup
- Review policies in each migration file
- Test with actual user accounts

## Next Steps

After applying migrations:

1. **Regenerate TypeScript types:**
   ```bash
   npm run types:generate
   ```

2. **Update application code:**
   - Ensure all queries match the new schema
   - Update any hardcoded table/column names

3. **Test core flows:**
   - User registration/login
   - Tenant creation
   - Student/staff management
   - Attendance and grades
   - Payments and invoices

## Support

If you encounter issues:
1. Check the migration file for syntax errors
2. Review Supabase logs in the dashboard
3. Verify your database connection
4. Ensure all prerequisites (extensions, enums) are created

