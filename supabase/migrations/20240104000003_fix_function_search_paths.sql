-- ============================================================================
-- Security Hardening Part 4: Fix Function Search Paths
-- Sets search_path = public for all RPC functions
-- Uses type-only signatures to avoid parameter name mismatches
-- ============================================================================

ALTER FUNCTION public.current_tenant_id() SET search_path = public, pg_temp;
ALTER FUNCTION public.is_platform_admin() SET search_path = public, pg_temp;

DO $$
BEGIN
  ALTER FUNCTION public.acquire_import_lock(TEXT, UUID, UUID) SET search_path = public, pg_temp;
EXCEPTION
  WHEN undefined_function THEN NULL;
END $$;

DO $$
BEGIN
  ALTER FUNCTION public.release_import_lock(TEXT, UUID, UUID) SET search_path = public, pg_temp;
EXCEPTION
  WHEN undefined_function THEN NULL;
END $$;

DO $$
BEGIN
  ALTER FUNCTION public.assign_hod(UUID, UUID, TEXT) SET search_path = public, pg_temp;
EXCEPTION
  WHEN undefined_function THEN NULL;
END $$;

DO $$
BEGIN
  ALTER FUNCTION public.notify_hod_assignment(TEXT, UUID, TEXT, UUID, UUID, UUID, UUID) SET search_path = public, pg_temp;
EXCEPTION
  WHEN undefined_function THEN NULL;
END $$;

DO $$
BEGIN
  ALTER FUNCTION public.check_quota_available(UUID, TEXT, INTEGER) SET search_path = public, pg_temp;
EXCEPTION
  WHEN undefined_function THEN NULL;
END $$;

DO $$
BEGIN
  ALTER FUNCTION public.check_and_increment_quota_atomic(UUID, TEXT, INTEGER) SET search_path = public, pg_temp;
EXCEPTION
  WHEN undefined_function THEN NULL;
END $$;

DO $$
BEGIN
  ALTER FUNCTION public.increment_usage_counter(UUID, TEXT, INTEGER) SET search_path = public, pg_temp;
EXCEPTION
  WHEN undefined_function THEN NULL;
END $$;

DO $$
BEGIN
  ALTER FUNCTION public.check_rate_limit(TEXT, TEXT, TEXT) SET search_path = public, pg_temp;
EXCEPTION
  WHEN undefined_function THEN NULL;
END $$;

DO $$
BEGIN
  ALTER FUNCTION public.revoke_user_session(UUID, UUID) SET search_path = public, pg_temp;
EXCEPTION
  WHEN undefined_function THEN NULL;
END $$;

DO $$
BEGIN
  ALTER FUNCTION public.revoke_all_other_sessions(UUID, UUID) SET search_path = public, pg_temp;
EXCEPTION
  WHEN undefined_function THEN NULL;
END $$;

DO $$
BEGIN
  ALTER FUNCTION public.create_invoice_with_items(UUID, UUID, JSON, TEXT, DATE) SET search_path = public, pg_temp;
EXCEPTION
  WHEN undefined_function THEN NULL;
END $$;

DO $$
BEGIN
  ALTER FUNCTION public.record_payment_atomic(UUID, NUMERIC, TEXT, TEXT, TEXT, TEXT, TEXT, UUID) SET search_path = public, pg_temp;
EXCEPTION
  WHEN undefined_function THEN NULL;
END $$;

DO $$
BEGIN
  ALTER FUNCTION public.generate_receipt_number(UUID) SET search_path = public, pg_temp;
EXCEPTION
  WHEN undefined_function THEN NULL;
END $$;

DO $$
BEGIN
  ALTER FUNCTION public.verify_receipt_uniqueness(TEXT, UUID) SET search_path = public, pg_temp;
EXCEPTION
  WHEN undefined_function THEN NULL;
END $$;

DO $$
BEGIN
  ALTER FUNCTION public.get_overdue_invoices(INTEGER) SET search_path = public, pg_temp;
EXCEPTION
  WHEN undefined_function THEN NULL;
END $$;

DO $$
BEGIN
  ALTER FUNCTION public.create_staff_with_profile(TEXT, TEXT, TEXT, UUID, DATE) SET search_path = public, pg_temp;
EXCEPTION
  WHEN undefined_function THEN NULL;
END $$;

DO $$
BEGIN
  ALTER FUNCTION public.create_student_with_profile(TEXT, TEXT, TEXT, DATE, TEXT, TEXT, DATE, TEXT, TEXT, TEXT, TEXT, TEXT) SET search_path = public, pg_temp;
EXCEPTION
  WHEN undefined_function THEN NULL;
END $$;

DO $$
BEGIN
  ALTER FUNCTION public.get_staff_departments(UUID) SET search_path = public, pg_temp;
EXCEPTION
  WHEN undefined_function THEN NULL;
END $$;

DO $$
BEGIN
  ALTER FUNCTION public.get_event_attendees(UUID) SET search_path = public, pg_temp;
EXCEPTION
  WHEN undefined_function THEN NULL;
END $$;

DO $$
BEGIN
  ALTER FUNCTION public.get_tenant_entitlements(UUID) SET search_path = public, pg_temp;
EXCEPTION
  WHEN undefined_function THEN NULL;
END $$;

DO $$
BEGIN
  ALTER FUNCTION public.initialize_tenant_for_signup(TEXT, TEXT, TEXT, TEXT, TEXT, TEXT) SET search_path = public, pg_temp;
EXCEPTION
  WHEN undefined_function THEN NULL;
END $$;

DO $$
BEGIN
  ALTER FUNCTION public.initialize_tenant_for_group_signup(TEXT, TEXT, TEXT, TEXT, TEXT) SET search_path = public, pg_temp;
EXCEPTION
  WHEN undefined_function THEN NULL;
END $$;

DO $$
BEGIN
  ALTER FUNCTION public.get_user_organizations(UUID) SET search_path = public, pg_temp;
EXCEPTION
  WHEN undefined_function THEN NULL;
END $$;

DO $$
BEGIN
  ALTER FUNCTION public.is_org_admin(UUID, UUID) SET search_path = public, pg_temp;
EXCEPTION
  WHEN undefined_function THEN NULL;
END $$;

DO $$
BEGIN
  ALTER FUNCTION public.is_org_billing(UUID, UUID) SET search_path = public, pg_temp;
EXCEPTION
  WHEN undefined_function THEN NULL;
END $$;

DO $$
BEGIN
  ALTER FUNCTION public.is_org_member(UUID, UUID) SET search_path = public, pg_temp;
EXCEPTION
  WHEN undefined_function THEN NULL;
END $$;

DO $$
BEGIN
  ALTER FUNCTION public.is_network_admin(UUID, UUID) SET search_path = public, pg_temp;
EXCEPTION
  WHEN undefined_function THEN NULL;
END $$;

DO $$
BEGIN
  ALTER FUNCTION public.has_role(UUID, app_role) SET search_path = public, pg_temp;
EXCEPTION
  WHEN undefined_function THEN NULL;
END $$;

DO $$
BEGIN
  ALTER FUNCTION public.has_role_in_department(UUID, TEXT, UUID) SET search_path = public, pg_temp;
EXCEPTION
  WHEN undefined_function THEN NULL;
END $$;

DO $$
BEGIN
  ALTER FUNCTION public.initialize_communication_permissions(UUID) SET search_path = public, pg_temp;
EXCEPTION
  WHEN undefined_function THEN NULL;
END $$;

DO $$
BEGIN
  ALTER FUNCTION public.is_email_whitelisted(TEXT, TEXT) SET search_path = public, pg_temp;
EXCEPTION
  WHEN undefined_function THEN NULL;
END $$;

DO $$
BEGIN
  ALTER FUNCTION public.increment_resource_download(UUID) SET search_path = public, pg_temp;
EXCEPTION
  WHEN undefined_function THEN NULL;
END $$;

DO $$
BEGIN
  ALTER FUNCTION public.verify_invitation_and_setup(TEXT, TEXT, TEXT) SET search_path = public, pg_temp;
EXCEPTION
  WHEN undefined_function THEN NULL;
END $$;

DO $$
BEGIN
  ALTER FUNCTION public.verify_student_pin(TEXT, DATE, TEXT) SET search_path = public, pg_temp;
EXCEPTION
  WHEN undefined_function THEN NULL;
END $$;

-- ============================================================================
-- Security Hardening Part 5: Fix Extension Schema
-- Moves uuid-ossp to extensions schema (safe as extensions is in search_path)
-- ============================================================================

-- Create schema if not exists (usually exists on Supabase)
CREATE SCHEMA IF NOT EXISTS extensions;

-- Move extension
-- We use DO block to avoid error if already moved
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_extension e 
    JOIN pg_namespace n ON e.extnamespace = n.oid 
    WHERE e.extname = 'uuid-ossp' AND n.nspname = 'public'
  ) THEN
    ALTER EXTENSION "uuid-ossp" SET SCHEMA extensions;
  END IF;
END $$;
