-- Function to verify invitation and get setup data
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