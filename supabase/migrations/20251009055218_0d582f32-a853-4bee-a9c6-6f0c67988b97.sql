-- Create user invitations table for temporary passwords
CREATE TABLE IF NOT EXISTS public.user_invitations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  school_id UUID NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  full_name TEXT NOT NULL,
  phone TEXT,
  role app_role NOT NULL,
  temporary_password_hash TEXT NOT NULL,
  invited_by UUID REFERENCES auth.users(id),
  expires_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '7 days'),
  used BOOLEAN DEFAULT FALSE,
  used_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(email, tenant_id)
);

-- Add password change tracking to profiles
ALTER TABLE public.profiles 
ADD COLUMN IF NOT EXISTS must_change_password BOOLEAN DEFAULT FALSE,
ADD COLUMN IF NOT EXISTS password_changed_at TIMESTAMPTZ;

-- Create user_schools junction table for multi-school access
CREATE TABLE IF NOT EXISTS public.user_schools (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  school_id UUID NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
  tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  is_primary BOOLEAN DEFAULT FALSE,
  added_by UUID REFERENCES auth.users(id),
  added_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(user_id, school_id)
);

-- Create index for performance
CREATE INDEX IF NOT EXISTS idx_user_invitations_email ON public.user_invitations(email);
CREATE INDEX IF NOT EXISTS idx_user_invitations_tenant ON public.user_invitations(tenant_id);
CREATE INDEX IF NOT EXISTS idx_user_schools_user ON public.user_schools(user_id);
CREATE INDEX IF NOT EXISTS idx_user_schools_school ON public.user_schools(school_id);

-- Enable RLS
ALTER TABLE public.user_invitations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_schools ENABLE ROW LEVEL SECURITY;

-- RLS policies for user_invitations
CREATE POLICY "Admins manage invitations in their tenant"
ON public.user_invitations
FOR ALL
TO authenticated
USING (
  tenant_id = get_user_tenant(auth.uid()) AND
  (has_role(auth.uid(), 'admin'::app_role) OR 
   has_role(auth.uid(), 'principal'::app_role) OR
   has_role(auth.uid(), 'owner'::app_role))
);

CREATE POLICY "Users view own invitation"
ON public.user_invitations
FOR SELECT
TO authenticated
USING (email = (SELECT email FROM auth.users WHERE id = auth.uid()));

-- RLS policies for user_schools
CREATE POLICY "Users view own school access"
ON public.user_schools
FOR SELECT
TO authenticated
USING (user_id = auth.uid());

CREATE POLICY "Admins manage user schools in their tenant"
ON public.user_schools
FOR ALL
TO authenticated
USING (
  tenant_id = get_user_tenant(auth.uid()) AND
  (has_role(auth.uid(), 'admin'::app_role) OR 
   has_role(auth.uid(), 'principal'::app_role) OR
   has_role(auth.uid(), 'owner'::app_role))
);

-- Function to verify temporary password and complete user setup
CREATE OR REPLACE FUNCTION public.verify_invitation_and_setup(
  p_email TEXT,
  p_temporary_password TEXT,
  p_new_password TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_invitation user_invitations%ROWTYPE;
  v_user_id UUID;
BEGIN
  -- Find active invitation
  SELECT * INTO v_invitation
  FROM user_invitations
  WHERE email = p_email
    AND used = FALSE
    AND expires_at > NOW();
    
  IF NOT FOUND THEN
    RETURN jsonb_build_object(
      'success', FALSE,
      'error', 'No valid invitation found for this email'
    );
  END IF;
  
  -- Verify temporary password
  IF NOT (crypt(p_temporary_password, v_invitation.temporary_password_hash) = v_invitation.temporary_password_hash) THEN
    RETURN jsonb_build_object(
      'success', FALSE,
      'error', 'Invalid temporary password'
    );
  END IF;
  
  -- Create user account with new password
  -- Note: This should be called from an edge function with admin privileges
  RETURN jsonb_build_object(
    'success', TRUE,
    'invitation_id', v_invitation.id,
    'tenant_id', v_invitation.tenant_id,
    'school_id', v_invitation.school_id,
    'role', v_invitation.role,
    'full_name', v_invitation.full_name
  );
END;
$$;