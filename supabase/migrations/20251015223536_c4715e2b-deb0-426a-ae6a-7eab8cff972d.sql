-- Create invitations table to track principal invitations
CREATE TABLE IF NOT EXISTS public.principal_invitations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL,
  school_name TEXT NOT NULL,
  school_level TEXT NOT NULL,
  school_country TEXT NOT NULL,
  principal_name TEXT NOT NULL,
  principal_email TEXT NOT NULL,
  principal_phone TEXT NOT NULL,
  invitation_token TEXT NOT NULL UNIQUE,
  status TEXT NOT NULL DEFAULT 'pending',
  invited_by UUID REFERENCES auth.users(id),
  invited_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  accepted_at TIMESTAMPTZ,
  expires_at TIMESTAMPTZ NOT NULL DEFAULT (now() + interval '7 days'),
  metadata JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.principal_invitations ENABLE ROW LEVEL SECURITY;

-- Owners can view their own invitations
CREATE POLICY "Owners can view their invitations"
  ON public.principal_invitations
  FOR SELECT
  USING (
    tenant_id IN (
      SELECT tenant_id FROM public.profiles WHERE id = auth.uid()
    )
    AND (
      has_role(auth.uid(), 'owner'::app_role) OR 
      has_role(auth.uid(), 'admin'::app_role)
    )
  );

-- Owners can create invitations
CREATE POLICY "Owners can create invitations"
  ON public.principal_invitations
  FOR INSERT
  WITH CHECK (
    tenant_id IN (
      SELECT tenant_id FROM public.profiles WHERE id = auth.uid()
    )
    AND (
      has_role(auth.uid(), 'owner'::app_role) OR 
      has_role(auth.uid(), 'admin'::app_role)
    )
  );

-- Owners can update their invitations
CREATE POLICY "Owners can update invitations"
  ON public.principal_invitations
  FOR UPDATE
  USING (
    tenant_id IN (
      SELECT tenant_id FROM public.profiles WHERE id = auth.uid()
    )
    AND (
      has_role(auth.uid(), 'owner'::app_role) OR 
      has_role(auth.uid(), 'admin'::app_role)
    )
  );

-- Add updated_at trigger
CREATE TRIGGER update_principal_invitations_updated_at
  BEFORE UPDATE ON public.principal_invitations
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

-- Create index for faster lookups
CREATE INDEX idx_principal_invitations_token ON public.principal_invitations(invitation_token);
CREATE INDEX idx_principal_invitations_status ON public.principal_invitations(status);
CREATE INDEX idx_principal_invitations_email ON public.principal_invitations(principal_email);