-- Function to create user invitation with hashed temporary password
CREATE OR REPLACE FUNCTION public.create_user_invitation(
  p_tenant_id UUID,
  p_school_id UUID,
  p_email TEXT,
  p_full_name TEXT,
  p_phone TEXT,
  p_role app_role,
  p_temporary_password TEXT,
  p_invited_by UUID
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_invitation_id UUID;
BEGIN
  INSERT INTO user_invitations (
    tenant_id,
    school_id,
    email,
    full_name,
    phone,
    role,
    temporary_password_hash,
    invited_by
  )
  VALUES (
    p_tenant_id,
    p_school_id,
    p_email,
    p_full_name,
    p_phone,
    p_role,
    crypt(p_temporary_password, gen_salt('bf')),
    p_invited_by
  )
  RETURNING id INTO v_invitation_id;
  
  RETURN v_invitation_id;
END;
$$;