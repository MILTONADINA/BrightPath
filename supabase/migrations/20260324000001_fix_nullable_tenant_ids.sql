-- Migration: Make tenant_id NOT NULL on operational tables
-- These tables were created with nullable tenant_id but all rows must belong to a tenant.
-- Orphaned rows (tenant_id IS NULL) are deleted before enforcing the constraint.
-- Date: 2026-03-24

BEGIN;

-- Remove any orphaned rows that have no tenant association.
-- In a healthy database these DELETEs should affect 0 rows.
DELETE FROM public.analytics_events      WHERE tenant_id IS NULL;
DELETE FROM public.audit_logs            WHERE tenant_id IS NULL;
DELETE FROM public.communication_logs    WHERE tenant_id IS NULL;
DELETE FROM public.data_export_requests  WHERE tenant_id IS NULL;
DELETE FROM public.dormitory_rooms       WHERE tenant_id IS NULL;
DELETE FROM public.hostel_rooms          WHERE tenant_id IS NULL;
DELETE FROM public.email_whitelist       WHERE tenant_id IS NULL;
DELETE FROM public.error_logs            WHERE tenant_id IS NULL;

-- Enforce NOT NULL — tenant isolation is mandatory for all operational tables.
ALTER TABLE public.analytics_events      ALTER COLUMN tenant_id SET NOT NULL;
ALTER TABLE public.audit_logs            ALTER COLUMN tenant_id SET NOT NULL;
ALTER TABLE public.communication_logs    ALTER COLUMN tenant_id SET NOT NULL;
ALTER TABLE public.data_export_requests  ALTER COLUMN tenant_id SET NOT NULL;
ALTER TABLE public.dormitory_rooms       ALTER COLUMN tenant_id SET NOT NULL;
ALTER TABLE public.hostel_rooms          ALTER COLUMN tenant_id SET NOT NULL;
ALTER TABLE public.email_whitelist       ALTER COLUMN tenant_id SET NOT NULL;
ALTER TABLE public.error_logs            ALTER COLUMN tenant_id SET NOT NULL;

COMMIT;
