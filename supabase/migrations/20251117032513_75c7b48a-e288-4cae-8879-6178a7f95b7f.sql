-- Fix security_audit_log RLS policies
-- The table exists but has no INSERT policy for authenticated users
-- This causes 403 errors when trying to log security events

BEGIN;

-- Add INSERT policy for all authenticated users
-- Security audit logs should be appendable by anyone (for audit trail integrity)
DROP POLICY IF EXISTS "Authenticated users can insert audit logs" ON public.security_audit_log;
CREATE POLICY "Authenticated users can insert audit logs"
  ON public.security_audit_log
  FOR INSERT
  WITH CHECK (
    -- Users can only insert logs for themselves or without a specific user
    auth.uid() IS NOT NULL 
    AND (user_id = auth.uid() OR user_id IS NULL)
  );

-- Verify policies
DO $$
DECLARE
  policy_count INTEGER;
BEGIN
  SELECT COUNT(*) INTO policy_count
  FROM pg_policies
  WHERE schemaname = 'public' AND tablename = 'security_audit_log';
  
  RAISE NOTICE '✓ security_audit_log has % policies', policy_count;
  
  IF policy_count < 4 THEN
    RAISE WARNING 'Expected at least 4 policies on security_audit_log (service_role ALL, admins SELECT, users SELECT own, authenticated INSERT)';
  ELSE
    RAISE NOTICE '✓ All required policies exist on security_audit_log';
  END IF;
END $$;

COMMIT;