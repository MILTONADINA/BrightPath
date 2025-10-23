-- Enable RLS on user_invitations_v2
ALTER TABLE public.user_invitations_v2 ENABLE ROW LEVEL SECURITY;

-- Admins can manage invitations in their tenant
CREATE POLICY "Admins manage invitations in their tenant"
ON public.user_invitations_v2
FOR ALL
TO authenticated
USING (
  tenant_id = get_user_tenant(auth.uid()) 
  AND (
    has_role(auth.uid(), 'admin'::app_role) 
    OR has_role(auth.uid(), 'principal'::app_role)
  )
);

-- Anyone can view invitations by token (for acceptance page)
CREATE POLICY "Anyone can view invitation by token"
ON public.user_invitations_v2
FOR SELECT
TO authenticated, anon
USING (true);

-- Users can update their own invitation status when accepting
CREATE POLICY "Users can update invitation when accepting"
ON public.user_invitations_v2
FOR UPDATE
TO authenticated, anon
USING (status = 'pending')
WITH CHECK (status = 'accepted');