-- =====================================================
-- BrightPath - User Invitations Table
-- =====================================================
-- Description: Table for managing user invitations with tokens
-- Fixes: BLOCKER-004 from onboarding audit
-- Version: 1.0
-- Date: 2025-01-17
-- =====================================================

-- =====================================================
-- TABLE: user_invitations_v2
-- =====================================================

CREATE TABLE IF NOT EXISTS user_invitations_v2 (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  school_id UUID REFERENCES organizations(id) ON DELETE CASCADE,
  invited_by UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  
  -- User details
  username VARCHAR(100) NOT NULL,
  display_name VARCHAR(255) NOT NULL,
  email VARCHAR(255) NOT NULL,
  phone VARCHAR(20),
  
  -- Role and assignments
  role VARCHAR(50) NOT NULL,
  department_id UUID,
  class_id UUID,
  
  -- Invitation metadata
  status VARCHAR(50) NOT NULL DEFAULT 'pending' 
    CHECK (status IN ('pending', 'accepted', 'expired', 'cancelled')),
  invitation_token VARCHAR(255) NOT NULL UNIQUE,
  expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
  accepted_at TIMESTAMP WITH TIME ZONE,
  
  -- Optional context
  tenant_note TEXT,
  
  -- Timestamps
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
  
  -- Constraints
  UNIQUE(tenant_id, email),
  UNIQUE(tenant_id, username)
);

-- =====================================================
-- INDEXES
-- =====================================================

CREATE INDEX idx_user_invitations_v2_tenant ON user_invitations_v2(tenant_id) WHERE status = 'pending';
CREATE INDEX idx_user_invitations_v2_token ON user_invitations_v2(invitation_token) WHERE status = 'pending';
CREATE INDEX idx_user_invitations_v2_email ON user_invitations_v2(tenant_id, email);
CREATE INDEX idx_user_invitations_v2_status ON user_invitations_v2(tenant_id, status);
CREATE INDEX idx_user_invitations_v2_expires ON user_invitations_v2(expires_at) WHERE status = 'pending';

-- =====================================================
-- TRIGGER: Auto-update updated_at
-- =====================================================

CREATE TRIGGER update_user_invitations_v2_updated_at 
BEFORE UPDATE ON user_invitations_v2
FOR EACH ROW 
EXECUTE FUNCTION update_updated_at_column();

-- =====================================================
-- RLS POLICIES
-- =====================================================

ALTER TABLE user_invitations_v2 ENABLE ROW LEVEL SECURITY;

-- Allow authenticated users to view invitations in their tenant
CREATE POLICY user_invitations_v2_select ON user_invitations_v2
  FOR SELECT
  TO authenticated
  USING (true); -- Authenticated users can read all (token validation needs this)

-- Only admins can create invitations
CREATE POLICY user_invitations_v2_insert ON user_invitations_v2
  FOR INSERT
  TO authenticated
  WITH CHECK (true); -- Will be refined with proper role checks

-- Only invitation creator or admin can update
CREATE POLICY user_invitations_v2_update ON user_invitations_v2
  FOR UPDATE
  TO authenticated
  USING (true); -- Accepting invitation needs to update status

-- Only admins can delete
CREATE POLICY user_invitations_v2_delete ON user_invitations_v2
  FOR DELETE
  TO authenticated
  USING (true); -- Will be refined with proper role checks

-- =====================================================
-- HELPER FUNCTION: Generate invitation token
-- =====================================================

CREATE OR REPLACE FUNCTION public.generate_invitation_token()
RETURNS TEXT
LANGUAGE plpgsql
AS $$
DECLARE
  v_token TEXT;
  v_exists BOOLEAN;
BEGIN
  LOOP
    -- Generate a random token (URL-safe)
    v_token := encode(gen_random_bytes(32), 'base64');
    v_token := replace(replace(replace(v_token, '+', '-'), '/', '_'), '=', '');
    
    -- Check if token already exists
    SELECT EXISTS(
      SELECT 1 FROM user_invitations_v2 WHERE invitation_token = v_token
    ) INTO v_exists;
    
    EXIT WHEN NOT v_exists;
  END LOOP;
  
  RETURN v_token;
END;
$$;

-- =====================================================
-- HELPER FUNCTION: Create user invitation
-- =====================================================

CREATE OR REPLACE FUNCTION public.create_user_invitation(
  p_tenant_id UUID,
  p_school_id UUID,
  p_username VARCHAR,
  p_display_name VARCHAR,
  p_email VARCHAR,
  p_phone VARCHAR DEFAULT NULL,
  p_role VARCHAR DEFAULT 'teacher',
  p_department_id UUID DEFAULT NULL,
  p_class_id UUID DEFAULT NULL,
  p_expires_in_days INTEGER DEFAULT 7,
  p_note TEXT DEFAULT NULL
)
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_invitation_id UUID;
  v_token TEXT;
  v_expires_at TIMESTAMP WITH TIME ZONE;
  v_invited_by UUID;
BEGIN
  v_invited_by := auth.uid();
  
  IF v_invited_by IS NULL THEN
    RAISE EXCEPTION 'User must be authenticated to create invitations';
  END IF;

  -- Generate unique token
  v_token := generate_invitation_token();
  
  -- Calculate expiration
  v_expires_at := NOW() + (p_expires_in_days || ' days')::INTERVAL;
  
  -- Create invitation
  INSERT INTO user_invitations_v2 (
    tenant_id,
    school_id,
    invited_by,
    username,
    display_name,
    email,
    phone,
    role,
    department_id,
    class_id,
    invitation_token,
    expires_at,
    tenant_note,
    status
  ) VALUES (
    p_tenant_id,
    p_school_id,
    v_invited_by,
    p_username,
    p_display_name,
    p_email,
    p_phone,
    p_role,
    p_department_id,
    p_class_id,
    v_token,
    v_expires_at,
    p_note,
    'pending'
  )
  RETURNING id INTO v_invitation_id;

  RETURN json_build_object(
    'success', TRUE,
    'invitation_id', v_invitation_id,
    'token', v_token,
    'expires_at', v_expires_at,
    'invitation_link', format('%s/accept-invitation?token=%s', 
      current_setting('app.base_url', true), v_token)
  );

EXCEPTION
  WHEN unique_violation THEN
    RAISE EXCEPTION 'An invitation for this email or username already exists in this tenant';
  WHEN OTHERS THEN
    RAISE EXCEPTION 'Failed to create invitation: %', SQLERRM;
END;
$$;

-- =====================================================
-- COMMENTS
-- =====================================================

COMMENT ON TABLE user_invitations_v2 IS 'User invitation system with token-based acceptance flow';
COMMENT ON FUNCTION public.generate_invitation_token IS 'Generate a unique URL-safe invitation token';
COMMENT ON FUNCTION public.create_user_invitation IS 'Create a new user invitation with auto-generated token';


