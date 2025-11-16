-- Clear All Data While Keeping Database Structure
-- This script removes all data from all tables but preserves:
--   - Table structures (columns, constraints, indexes)
--   - RLS policies
--   - Functions and triggers
--   - Sequences (will be reset)
--   - Enums and types
--
-- WARNING: This will delete ALL data from ALL tables!
-- Use with caution. This is irreversible.
--
-- Usage: Apply this migration in Lovable Cloud SQL Editor

BEGIN;

-- =====================================================
-- STEP 1: Disable triggers temporarily (for performance)
-- =====================================================
SET session_replication_role = 'replica';

-- =====================================================
-- STEP 2: Truncate all tables with CASCADE
-- CASCADE automatically handles foreign key dependencies
-- =====================================================

-- Core authentication and user tables (must be first due to foreign keys)
TRUNCATE TABLE public.profiles CASCADE;
TRUNCATE TABLE public.user_roles CASCADE;
TRUNCATE TABLE public.org_users CASCADE;
TRUNCATE TABLE public.user_schools CASCADE;
TRUNCATE TABLE public.username_identities CASCADE;

-- Multi-tenancy tables
TRUNCATE TABLE public.tenants CASCADE;
TRUNCATE TABLE public.organizations CASCADE;
TRUNCATE TABLE public.schools CASCADE;
TRUNCATE TABLE public.networks CASCADE;
TRUNCATE TABLE public.network_users CASCADE;

-- Academic structure
TRUNCATE TABLE public.academic_years CASCADE;
TRUNCATE TABLE public.terms CASCADE;
TRUNCATE TABLE public.programs CASCADE;
TRUNCATE TABLE public.class_sections CASCADE;
TRUNCATE TABLE public.courses CASCADE;
TRUNCATE TABLE public.course_units CASCADE;
TRUNCATE TABLE public.course_materials CASCADE;

-- Students and staff
TRUNCATE TABLE public.students CASCADE;
TRUNCATE TABLE public.staff CASCADE;
TRUNCATE TABLE public.staff_departments CASCADE;
TRUNCATE TABLE public.enrollments CASCADE;
TRUNCATE TABLE public.departments CASCADE;
TRUNCATE TABLE public.department_delegations CASCADE;

-- Assessments and grades
TRUNCATE TABLE public.assessments CASCADE;
TRUNCATE TABLE public.grades CASCADE;
TRUNCATE TABLE public.grade_audits CASCADE;
TRUNCATE TABLE public.grade_scale_settings CASCADE;
TRUNCATE TABLE public.assessment_coverage CASCADE;
TRUNCATE TABLE public.mean_score_cache CASCADE;

-- Attendance
TRUNCATE TABLE public.attendance_sessions CASCADE;
TRUNCATE TABLE public.attendance_records CASCADE;

-- Finance
TRUNCATE TABLE public.fee_profiles CASCADE;
TRUNCATE TABLE public.invoices CASCADE;
TRUNCATE TABLE public.invoice_items CASCADE;
TRUNCATE TABLE public.payments CASCADE;
TRUNCATE TABLE public.receipts CASCADE;
TRUNCATE TABLE public.payment_transactions CASCADE;
TRUNCATE TABLE public.payment_gateways CASCADE;

-- Communication
TRUNCATE TABLE public.messages CASCADE;
TRUNCATE TABLE public.message_approvals CASCADE;
TRUNCATE TABLE public.communication_templates CASCADE;
TRUNCATE TABLE public.communication_settings CASCADE;
TRUNCATE TABLE public.communication_permissions CASCADE;
TRUNCATE TABLE public.broadcast_logs CASCADE;
TRUNCATE TABLE public.consents CASCADE;

-- Notifications
TRUNCATE TABLE public.notifications CASCADE;
TRUNCATE TABLE public.notification_templates CASCADE;
TRUNCATE TABLE public.notification_preferences CASCADE;
TRUNCATE TABLE public.system_notifications CASCADE;

-- Calendar and events
TRUNCATE TABLE public.calendar_events CASCADE;
TRUNCATE TABLE public.calendar_event_attendees CASCADE;
TRUNCATE TABLE public.calendar_event_reminders CASCADE;
TRUNCATE TABLE public.country_calendar_settings CASCADE;

-- Library
TRUNCATE TABLE public.library_books CASCADE;
TRUNCATE TABLE public.library_transactions CASCADE;

-- Timetable
TRUNCATE TABLE public.timetable_slots CASCADE;

-- Admissions
TRUNCATE TABLE public.admission_number_formats CASCADE;
TRUNCATE TABLE public.admission_counters CASCADE;

-- Onboarding and signup
TRUNCATE TABLE public.onboarding_state CASCADE;
TRUNCATE TABLE public.signup_intents CASCADE;
TRUNCATE TABLE public.email_whitelist CASCADE;
TRUNCATE TABLE public.institutional_domains CASCADE;

-- Plans and subscriptions
TRUNCATE TABLE public.plan_templates CASCADE;
TRUNCATE TABLE public.plan_instances CASCADE;
TRUNCATE TABLE public.plan_definitions CASCADE;
TRUNCATE TABLE public.plan_features CASCADE;
TRUNCATE TABLE public.plan_entitlements CASCADE;
TRUNCATE TABLE public.plan_catalog CASCADE;
TRUNCATE TABLE public.plan_builder_catalog CASCADE;
TRUNCATE TABLE public.tenant_plans CASCADE;
TRUNCATE TABLE public.tenant_subscription CASCADE;
TRUNCATE TABLE public.subscription_plans CASCADE;
TRUNCATE TABLE public.subscription_invoices CASCADE;
TRUNCATE TABLE public.subscription_line_items CASCADE;
TRUNCATE TABLE public.subscription_payments CASCADE;
TRUNCATE TABLE public.tenant_feature_overrides CASCADE;
TRUNCATE TABLE public.tenant_feature_flags CASCADE;
TRUNCATE TABLE public.tenant_addons CASCADE;
TRUNCATE TABLE public.tenant_config CASCADE;
TRUNCATE TABLE public.contract_overrides CASCADE;
TRUNCATE TABLE public.upgrade_requests CASCADE;

-- Feature management
TRUNCATE TABLE public.feature_catalog CASCADE;
TRUNCATE TABLE public.feature_flags CASCADE;
TRUNCATE TABLE public.feature_levels CASCADE;
TRUNCATE TABLE public.parameter_catalog CASCADE;
TRUNCATE TABLE public.addon_catalog CASCADE;
TRUNCATE TABLE public.pricing_rules CASCADE;
TRUNCATE TABLE public.pricing_tiers CASCADE;
TRUNCATE TABLE public.entitlement_denials CASCADE;

-- Billing and payments
TRUNCATE TABLE public.billing_history CASCADE;
TRUNCATE TABLE public.organization_billing_contacts CASCADE;
TRUNCATE TABLE public.stripe_settings CASCADE;
TRUNCATE TABLE public.stripe_webhook_events CASCADE;
TRUNCATE TABLE public.mpesa_settings CASCADE;
TRUNCATE TABLE public.sms_settings CASCADE;
TRUNCATE TABLE public.whatsapp_settings CASCADE;

-- Principal management
TRUNCATE TABLE public.principal_invitations CASCADE;
TRUNCATE TABLE public.principal_transfer_requests CASCADE;
TRUNCATE TABLE public.parent_verifications CASCADE;

-- Security and audit
TRUNCATE TABLE public.audit_logs CASCADE;
TRUNCATE TABLE public.security_audit_log CASCADE;
TRUNCATE TABLE public.security_settings CASCADE;
TRUNCATE TABLE public.error_logs CASCADE;
TRUNCATE TABLE public.activities CASCADE;
TRUNCATE TABLE public.analytics_events CASCADE;
TRUNCATE TABLE public.performance_metrics CASCADE;
TRUNCATE TABLE public.system_health_metrics CASCADE;

-- OTP and authentication
TRUNCATE TABLE public.otp_codes CASCADE;
TRUNCATE TABLE public.otp_attempts CASCADE;
TRUNCATE TABLE public.otp_verifications CASCADE;
TRUNCATE TABLE public.student_pin_verification CASCADE;
TRUNCATE TABLE public.user_sessions CASCADE;
TRUNCATE TABLE public.impersonation_sessions CASCADE;

-- Data management
TRUNCATE TABLE public.import_history CASCADE;
TRUNCATE TABLE public.import_audit_log CASCADE;
TRUNCATE TABLE public.import_idempotency_keys CASCADE;
TRUNCATE TABLE public.import_locks CASCADE;
TRUNCATE TABLE public.data_deletion_requests CASCADE;

-- Rate limiting
TRUNCATE TABLE public.rate_limit_configs CASCADE;
TRUNCATE TABLE public.rate_limit_log CASCADE;
TRUNCATE TABLE public.rate_limit_usage CASCADE;

-- Usage tracking
TRUNCATE TABLE public.usage_counters CASCADE;
TRUNCATE TABLE public.usage_events CASCADE;
TRUNCATE TABLE public.usage_snapshots_daily CASCADE;

-- API and integrations
TRUNCATE TABLE public.api_keys CASCADE;
TRUNCATE TABLE public.integration_logs CASCADE;
TRUNCATE TABLE public.webhook_endpoints CASCADE;
TRUNCATE TABLE public.webhook_deliveries CASCADE;

-- Automation
TRUNCATE TABLE public.automation_workflows CASCADE;
TRUNCATE TABLE public.workflow_executions CASCADE;
TRUNCATE TABLE public.reminder_schedule CASCADE;

-- System tables
TRUNCATE TABLE public.system_settings CASCADE;
TRUNCATE TABLE public.country_presets CASCADE;
TRUNCATE TABLE public.role_descriptions CASCADE;
TRUNCATE TABLE public.role_permissions CASCADE;
TRUNCATE TABLE public.deployments CASCADE;
TRUNCATE TABLE public.batch_operations CASCADE;
TRUNCATE TABLE public.backup_logs CASCADE;
TRUNCATE TABLE public.idempotency_keys CASCADE;

-- PWA
TRUNCATE TABLE public.pwa_installations CASCADE;

-- Accessibility
TRUNCATE TABLE public.accessibility_preferences CASCADE;

-- Offline support
TRUNCATE TABLE public.offline_packs CASCADE;
TRUNCATE TABLE public.offline_sync_queue CASCADE;

-- =====================================================
-- STEP 3: Reset all sequences to start from 1
-- =====================================================

-- Reset receipt_number sequence
DO $$
DECLARE
    seq_record RECORD;
BEGIN
    FOR seq_record IN
        SELECT sequence_name
        FROM information_schema.sequences
        WHERE sequence_schema = 'public'
    LOOP
        EXECUTE 'ALTER SEQUENCE ' || quote_ident(seq_record.sequence_name) || ' RESTART WITH 1';
        RAISE NOTICE 'Reset sequence: %', seq_record.sequence_name;
    END LOOP;
END $$;

-- =====================================================
-- STEP 4: Re-enable triggers
-- =====================================================
SET session_replication_role = 'origin';

-- =====================================================
-- STEP 5: Verify cleanup
-- =====================================================
DO $$
DECLARE
    table_record RECORD;
    row_count BIGINT;
    total_tables INTEGER := 0;
    tables_with_data INTEGER := 0;
BEGIN
    RAISE NOTICE 'Verifying data cleanup...';

    FOR table_record IN
        SELECT table_name
        FROM information_schema.tables
        WHERE table_schema = 'public'
        AND table_type = 'BASE TABLE'
        AND table_name NOT LIKE 'pg_%'
        AND table_name NOT LIKE '_%'
        ORDER BY table_name
    LOOP
        total_tables := total_tables + 1;
        EXECUTE 'SELECT COUNT(*) FROM ' || quote_ident(table_record.table_name) INTO row_count;

        IF row_count > 0 THEN
            tables_with_data := tables_with_data + 1;
            RAISE WARNING 'Table % still has % rows', table_record.table_name, row_count;
        END IF;
    END LOOP;

    RAISE NOTICE 'Cleanup verification complete:';
    RAISE NOTICE '  Total tables checked: %', total_tables;
    RAISE NOTICE '  Tables with remaining data: %', tables_with_data;

    IF tables_with_data = 0 THEN
        RAISE NOTICE '✓ All tables are empty. Database structure preserved.';
    ELSE
        RAISE WARNING '⚠ Some tables still contain data. Check warnings above.';
    END IF;
END $$;

COMMIT;

-- =====================================================
-- SUMMARY
-- =====================================================
-- All data has been removed from all tables.
-- Database structure (tables, columns, constraints, indexes, RLS policies, functions) is preserved.
-- Sequences have been reset to start from 1.
-- You can now start fresh with new data.

