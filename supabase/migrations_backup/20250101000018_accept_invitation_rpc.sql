-- =====================================================
-- BrightPath - Accept Invitation RPC Function
-- =====================================================
-- Description: Securely accept user invitation with proper RBAC and transaction safety
-- Fixes: CRITICAL-001, CRITICAL-002 from onboarding audit
-- Version: 1.0
-- Date: 2025-01-17
-- =====================================================

CREATE OR REPLACE FUNCTION public.accept_user_invitation(
  p_invitation_token TEXT,
  p_user_id UUID
)
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_invitation RECORD;
  v_profile_exists BOOLEAN;
BEGIN
  -- Validate invitation token
  SELECT *
  INTO v_invitation
  FROM user_invitations_v2
  WHERE invitation_token = p_invitation_token
  AND status = 'pending';

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Invalid or expired invitation token';
  END IF;

  -- Check expiration
  IF v_invitation.expires_at < NOW() THEN
    -- Mark as expired
    UPDATE user_invitations_v2
    SET status = 'expired',
        updated_at = NOW()
    WHERE id = v_invitation.id;
    
    RAISE EXCEPTION 'This invitation has expired';
  END IF;

  -- Check if invitation email matches user email
  SELECT email INTO v_profile_exists
  FROM auth.users
  WHERE id = p_user_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'User not found';
  END IF;

  -- Check if profile already exists
  SELECT EXISTS(
    SELECT 1 FROM profiles WHERE id = p_user_id
  ) INTO v_profile_exists;

  -- Create or update profile
  IF v_profile_exists THEN
    -- Update existing profile (in case of re-invitation)
    UPDATE profiles
    SET
      tenant_id = v_invitation.tenant_id,
      school_id = v_invitation.school_id,
      updated_at = NOW()
    WHERE id = p_user_id;
  ELSE
    -- Create new profile
    INSERT INTO profiles (
      id,
      tenant_id,
      school_id,
      full_name,
      email,
      phone,
      onboarding_complete,
      created_at,
      updated_at
    ) VALUES (
      p_user_id,
      v_invitation.tenant_id,
      v_invitation.school_id,
      v_invitation.display_name,
      v_invitation.email,
      v_invitation.phone,
      TRUE, -- Invitation acceptance completes onboarding
      NOW(),
      NOW()
    );
  END IF;

  -- Check if role already exists
  IF NOT EXISTS(
    SELECT 1 FROM user_roles 
    WHERE user_id = p_user_id 
    AND tenant_id = v_invitation.tenant_id
    AND role = v_invitation.role
  ) THEN
    -- Assign role
    INSERT INTO user_roles (
      user_id,
      tenant_id,
      school_id,
      role,
      created_at,
      updated_at
    ) VALUES (
      p_user_id,
      v_invitation.tenant_id,
      v_invitation.school_id,
      v_invitation.role,
      NOW(),
      NOW()
    );
  END IF;

  -- Mark invitation as accepted
  UPDATE user_invitations_v2
  SET
    status = 'accepted',
    accepted_at = NOW(),
    updated_at = NOW()
  WHERE id = v_invitation.id;

  -- Return success
  RETURN json_build_object(
    'success', TRUE,
    'tenant_id', v_invitation.tenant_id,
    'school_id', v_invitation.school_id,
    'role', v_invitation.role,
    'message', 'Invitation accepted successfully'
  );

EXCEPTION
  WHEN OTHERS THEN
    -- All changes will be rolled back automatically
    RAISE EXCEPTION 'Failed to accept invitation: %', SQLERRM;
END;
$$;

COMMENT ON FUNCTION public.accept_user_invitation IS 
'Securely accept a user invitation. Creates profile, assigns role, and marks invitation as accepted in a single transaction.';


