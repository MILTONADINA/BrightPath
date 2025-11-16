-- Create impersonation_sessions table for platform admin support
-- Allows platform admins to impersonate users with full audit logging

CREATE TABLE IF NOT EXISTS public.impersonation_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  admin_user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  target_user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  target_tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  reason TEXT NOT NULL,
  started_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at TIMESTAMPTZ NOT NULL,
  ended_at TIMESTAMPTZ,
  metadata JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Create indexes for efficient querying
CREATE INDEX IF NOT EXISTS idx_impersonation_sessions_admin ON public.impersonation_sessions(admin_user_id);
CREATE INDEX IF NOT EXISTS idx_impersonation_sessions_target ON public.impersonation_sessions(target_user_id);
CREATE INDEX IF NOT EXISTS idx_impersonation_sessions_tenant ON public.impersonation_sessions(target_tenant_id);
CREATE INDEX IF NOT EXISTS idx_impersonation_sessions_active ON public.impersonation_sessions(admin_user_id, ended_at)
  WHERE ended_at IS NULL;

-- Enable RLS
ALTER TABLE public.impersonation_sessions ENABLE ROW LEVEL SECURITY;

-- Policy: Platform admins can view all impersonation sessions
CREATE POLICY "Platform admins view all impersonation sessions"
  ON public.impersonation_sessions
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE profiles.id = auth.uid()
        AND profiles.role = 'platform_admin'
    )
  );

-- Policy: Platform admins can create impersonation sessions
CREATE POLICY "Platform admins create impersonation sessions"
  ON public.impersonation_sessions
  FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE profiles.id = auth.uid()
        AND profiles.role = 'platform_admin'
    )
    AND admin_user_id = auth.uid()
  );

-- Policy: Platform admins can update their own sessions
CREATE POLICY "Platform admins update own sessions"
  ON public.impersonation_sessions
  FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE profiles.id = auth.uid()
        AND profiles.role = 'platform_admin'
    )
    AND admin_user_id = auth.uid()
  );

-- Add comment
COMMENT ON TABLE public.impersonation_sessions IS 'Tracks platform admin impersonation sessions for support purposes. All actions during impersonation are logged for audit.';

