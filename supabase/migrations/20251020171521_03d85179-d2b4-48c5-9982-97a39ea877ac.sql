-- Create user_invitations_v2 table for username-based invitations
CREATE TABLE IF NOT EXISTS public.user_invitations_v2 (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  invited_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  
  -- Username-based identity
  username TEXT NOT NULL,
  display_name TEXT NOT NULL,
  email TEXT,
  phone TEXT,
  
  -- Role and assignment
  role app_role NOT NULL,
  department_id UUID REFERENCES public.departments(id) ON DELETE SET NULL,
  class_id UUID REFERENCES public.class_sections(id) ON DELETE SET NULL,
  
  -- Security
  temp_password_hash TEXT NOT NULL,
  invitation_token TEXT NOT NULL UNIQUE,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'cancelled', 'expired')),
  
  -- Timestamps
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at TIMESTAMPTZ NOT NULL,
  accepted_at TIMESTAMPTZ,
  
  -- Metadata
  tenant_note TEXT,
  
  -- Indexes for performance
  CONSTRAINT unique_username_per_tenant UNIQUE (tenant_id, username)
);

-- Create indexes
CREATE INDEX idx_user_invitations_v2_tenant ON public.user_invitations_v2(tenant_id);
CREATE INDEX idx_user_invitations_v2_token ON public.user_invitations_v2(invitation_token);
CREATE INDEX idx_user_invitations_v2_status ON public.user_invitations_v2(status);
CREATE INDEX idx_user_invitations_v2_expires ON public.user_invitations_v2(expires_at);

-- Enable RLS
ALTER TABLE public.user_invitations_v2 ENABLE ROW LEVEL SECURITY;

-- RLS Policies
CREATE POLICY "Admins can view invitations in their tenant"
  ON public.user_invitations_v2
  FOR SELECT
  USING (
    tenant_id = get_user_tenant(auth.uid()) 
    AND (
      has_role(auth.uid(), 'admin'::app_role) 
      OR has_role(auth.uid(), 'principal'::app_role)
      OR has_role(auth.uid(), 'owner'::app_role)
    )
  );

CREATE POLICY "Admins can create invitations"
  ON public.user_invitations_v2
  FOR INSERT
  WITH CHECK (
    tenant_id = get_user_tenant(auth.uid()) 
    AND (
      has_role(auth.uid(), 'admin'::app_role) 
      OR has_role(auth.uid(), 'principal'::app_role)
      OR has_role(auth.uid(), 'owner'::app_role)
    )
  );

CREATE POLICY "Admins can update invitations in their tenant"
  ON public.user_invitations_v2
  FOR UPDATE
  USING (
    tenant_id = get_user_tenant(auth.uid()) 
    AND (
      has_role(auth.uid(), 'admin'::app_role) 
      OR has_role(auth.uid(), 'principal'::app_role)
      OR has_role(auth.uid(), 'owner'::app_role)
    )
  );

-- Public can view invitations by token (for accepting)
CREATE POLICY "Anyone can view invitation by valid token"
  ON public.user_invitations_v2
  FOR SELECT
  USING (
    status = 'pending' 
    AND expires_at > NOW()
  );

-- Trigger to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_user_invitations_v2_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Add updated_at column
ALTER TABLE public.user_invitations_v2 
ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

CREATE TRIGGER trigger_update_user_invitations_v2_timestamp
  BEFORE UPDATE ON public.user_invitations_v2
  FOR EACH ROW
  EXECUTE FUNCTION update_user_invitations_v2_updated_at();