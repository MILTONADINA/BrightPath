-- Fix function search paths for security (WARN 0011_function_search_path_mutable)
-- Set explicit search_path for all SECURITY DEFINER functions

-- Functions that need search_path set to empty string (most secure)
ALTER FUNCTION public.clear_temp_password_on_accept() SET search_path = '';
ALTER FUNCTION public.verify_receipt_uniqueness(text) SET search_path = '';
ALTER FUNCTION public.update_updated_at_column() SET search_path = '';
ALTER FUNCTION public.update_user_invitations_v2_updated_at() SET search_path = '';
ALTER FUNCTION public.mark_email_used(text) SET search_path = '';
ALTER FUNCTION public.update_last_updated_at_column() SET search_path = '';
ALTER FUNCTION public.set_attendance_record_tenant() SET search_path = '';
ALTER FUNCTION public.set_enrollment_tenant() SET search_path = '';
ALTER FUNCTION public.set_grade_tenant() SET search_path = '';

-- Extension management (WARN 0014_extension_in_public)
-- Create extensions schema if it doesn't exist
CREATE SCHEMA IF NOT EXISTS extensions;

-- Move pgcrypto to extensions schema (if it exists in public)
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_extension 
    WHERE extname = 'pgcrypto' 
    AND extnamespace = (SELECT oid FROM pg_namespace WHERE nspname = 'public')
  ) THEN
    ALTER EXTENSION pgcrypto SET SCHEMA extensions;
  END IF;
END $$;

-- Grant necessary permissions
GRANT USAGE ON SCHEMA extensions TO PUBLIC;