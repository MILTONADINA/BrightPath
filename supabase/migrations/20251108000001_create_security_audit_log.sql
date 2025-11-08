-- Create security audit log table
CREATE TABLE IF NOT EXISTS public.security_audit_log (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  event_type TEXT NOT NULL,
  user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  tenant_id UUID REFERENCES public.tenants(id) ON DELETE CASCADE,
  ip_address TEXT,
  user_agent TEXT,
  metadata JSONB,
  severity TEXT NOT NULL CHECK (severity IN ('low', 'medium', 'high', 'critical')),
  description TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Create indexes for efficient querying
CREATE INDEX IF NOT EXISTS idx_security_audit_log_user_id ON public.security_audit_log(user_id);
CREATE INDEX IF NOT EXISTS idx_security_audit_log_tenant_id ON public.security_audit_log(tenant_id);
CREATE INDEX IF NOT EXISTS idx_security_audit_log_event_type ON public.security_audit_log(event_type);
CREATE INDEX IF NOT EXISTS idx_security_audit_log_severity ON public.security_audit_log(severity);
CREATE INDEX IF NOT EXISTS idx_security_audit_log_created_at ON public.security_audit_log(created_at DESC);

-- Enable RLS
ALTER TABLE public.security_audit_log ENABLE ROW LEVEL SECURITY;

-- Policy: Service role can manage all audit logs
CREATE POLICY "Service role can manage all audit logs"
  ON public.security_audit_log
  FOR ALL
  USING (auth.jwt() ->> 'role' = 'service_role');

-- Policy: Admins and owners can view audit logs for their tenant
CREATE POLICY "Admins can view tenant audit logs"
  ON public.security_audit_log
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE profiles.id = auth.uid()
        AND profiles.tenant_id = security_audit_log.tenant_id
        AND profiles.role IN ('admin', 'owner', 'platform_admin')
    )
  );

-- Policy: Users can view their own audit logs
CREATE POLICY "Users can view own audit logs"
  ON public.security_audit_log
  FOR SELECT
  USING (auth.uid() = user_id);

-- Add comment
COMMENT ON TABLE public.security_audit_log IS 'Comprehensive audit trail for security-related events across the platform';

-- Create a function to automatically delete old audit logs (data retention policy)
CREATE OR REPLACE FUNCTION public.cleanup_old_audit_logs()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Delete audit logs older than 2 years (adjust as needed for compliance requirements)
  DELETE FROM public.security_audit_log
  WHERE created_at < NOW() - INTERVAL '2 years';
END;
$$;

-- Add comment to function
COMMENT ON FUNCTION public.cleanup_old_audit_logs() IS 'Removes audit logs older than 2 years to comply with data retention policies';

