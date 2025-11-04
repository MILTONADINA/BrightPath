-- Create data_deletion_requests table for GDPR compliance
-- Allows users to request deletion of their personal data
-- Requires admin approval for data integrity

CREATE TABLE IF NOT EXISTS public.data_deletion_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  reason TEXT,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected', 'completed')),
  requested_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  reviewed_by UUID REFERENCES auth.users(id),
  reviewed_at TIMESTAMPTZ,
  rejection_reason TEXT,
  completed_at TIMESTAMPTZ,
  metadata JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.data_deletion_requests ENABLE ROW LEVEL SECURITY;

-- Users can view their own deletion requests
CREATE POLICY "Users view own deletion requests"
ON public.data_deletion_requests
FOR SELECT
TO authenticated
USING (user_id = auth.uid());

-- Users can create their own deletion requests
CREATE POLICY "Users create own deletion requests"
ON public.data_deletion_requests
FOR INSERT
TO authenticated
WITH CHECK (user_id = auth.uid());

-- Admins and owners can view all deletion requests in their tenant
CREATE POLICY "Admins view tenant deletion requests"
ON public.data_deletion_requests
FOR SELECT
TO authenticated
USING (
  tenant_id = get_user_tenant(auth.uid())
  AND (has_role(auth.uid(), 'admin') OR has_role(auth.uid(), 'owner') OR has_role(auth.uid(), 'platform_admin'))
);

-- Admins and owners can update deletion requests in their tenant
CREATE POLICY "Admins update tenant deletion requests"
ON public.data_deletion_requests
FOR UPDATE
TO authenticated
USING (
  tenant_id = get_user_tenant(auth.uid())
  AND (has_role(auth.uid(), 'admin') OR has_role(auth.uid(), 'owner') OR has_role(auth.uid(), 'platform_admin'))
)
WITH CHECK (
  tenant_id = get_user_tenant(auth.uid())
  AND (has_role(auth.uid(), 'admin') OR has_role(auth.uid(), 'owner') OR has_role(auth.uid(), 'platform_admin'))
);

-- Add indexes for performance
CREATE INDEX idx_data_deletion_requests_user ON public.data_deletion_requests(user_id, created_at DESC);
CREATE INDEX idx_data_deletion_requests_tenant ON public.data_deletion_requests(tenant_id, status, created_at DESC);
CREATE INDEX idx_data_deletion_requests_status ON public.data_deletion_requests(status, requested_at);

-- Add updated_at trigger
CREATE OR REPLACE FUNCTION public.update_data_deletion_requests_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

CREATE TRIGGER update_data_deletion_requests_updated_at
  BEFORE UPDATE ON public.data_deletion_requests
  FOR EACH ROW
  EXECUTE FUNCTION public.update_data_deletion_requests_updated_at();

-- Add comment
COMMENT ON TABLE public.data_deletion_requests IS 'GDPR compliance: User requests for data deletion, requires admin approval';

