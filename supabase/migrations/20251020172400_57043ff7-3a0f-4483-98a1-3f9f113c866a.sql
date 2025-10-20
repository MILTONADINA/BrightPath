-- Create username_identities table for username-based authentication
CREATE TABLE IF NOT EXISTS public.username_identities (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  username TEXT NOT NULL,
  canonical_username TEXT NOT NULL UNIQUE,
  display_name TEXT NOT NULL,
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  last_reauth_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(tenant_id, canonical_username)
);

-- Create index for faster username lookups
CREATE INDEX idx_username_identities_canonical ON public.username_identities(canonical_username);
CREATE INDEX idx_username_identities_user_id ON public.username_identities(user_id);
CREATE INDEX idx_username_identities_tenant_id ON public.username_identities(tenant_id);

-- Enable RLS
ALTER TABLE public.username_identities ENABLE ROW LEVEL SECURITY;

-- RLS Policies
CREATE POLICY "Users can view own username identity"
  ON public.username_identities
  FOR SELECT
  USING (user_id = auth.uid());

CREATE POLICY "Users can insert own username identity"
  ON public.username_identities
  FOR INSERT
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "Users can update own username identity"
  ON public.username_identities
  FOR UPDATE
  USING (user_id = auth.uid());

CREATE POLICY "Admins can view username identities in their tenant"
  ON public.username_identities
  FOR SELECT
  USING (
    tenant_id = get_user_tenant(auth.uid()) AND
    (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'principal'::app_role) OR has_role(auth.uid(), 'owner'::app_role))
  );

CREATE POLICY "System can query username identities for authentication"
  ON public.username_identities
  FOR SELECT
  USING (true);

-- Trigger for updated_at
CREATE TRIGGER update_username_identities_updated_at
  BEFORE UPDATE ON public.username_identities
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

-- Add index to user_invitations_v2 for better performance
CREATE INDEX IF NOT EXISTS idx_user_invitations_v2_token ON public.user_invitations_v2(invitation_token);
CREATE INDEX IF NOT EXISTS idx_user_invitations_v2_status ON public.user_invitations_v2(status, expires_at);
CREATE INDEX IF NOT EXISTS idx_user_invitations_v2_tenant ON public.user_invitations_v2(tenant_id, status);