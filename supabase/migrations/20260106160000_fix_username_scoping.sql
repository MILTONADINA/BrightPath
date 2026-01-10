-- Migration: Fix Username Scoping and Reconstruct Missing Identity Table
-- Description: Adds tenant_id to user_identity, scopes uniqueness, and updates validation RPCs.

-- 1. Ensure user_identity table exists (Reconstruction from inference)
CREATE TABLE IF NOT EXISTS user_identity (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  username TEXT NOT NULL,
  canonical_username TEXT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  last_reauth_at TIMESTAMP WITH TIME ZONE
);

-- 2. Add tenant_id column if it doesn't exist
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'user_identity' AND column_name = 'tenant_id') THEN
        ALTER TABLE user_identity ADD COLUMN tenant_id UUID REFERENCES tenants(id) ON DELETE CASCADE;
    END IF;
END $$;

-- 3. Update Indexes (Remove global uniqueness, add scoped uniqueness)
DROP INDEX IF EXISTS idx_user_identity_username;
DROP INDEX IF EXISTS idx_user_identity_canonical;
-- Drop old unique constraint if it exists (name might vary, so we try standard names or rely on logic)
ALTER TABLE user_identity DROP CONSTRAINT IF EXISTS user_identity_username_key;
ALTER TABLE user_identity DROP CONSTRAINT IF EXISTS user_identity_canonical_username_key;

-- Create new scoped unique index
CREATE UNIQUE INDEX IF NOT EXISTS idx_user_identity_tenant_canonical ON user_identity(tenant_id, canonical_username);
CREATE INDEX IF NOT EXISTS idx_user_identity_user_id ON user_identity(user_id);

-- 4. Redefine username_exists RPC (Scoped)
CREATE OR REPLACE FUNCTION username_exists(
  p_username TEXT,
  p_tenant_id UUID
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_exists BOOLEAN;
  v_canonical TEXT;
BEGIN
  -- Normalize username (lowercase, trim)
  v_canonical := LOWER(TRIM(p_username));
  
  SELECT EXISTS (
    SELECT 1 
    FROM user_identity 
    WHERE tenant_id = p_tenant_id 
      AND canonical_username = v_canonical
  ) INTO v_exists;
  
  RETURN v_exists;
END;
$$;

-- 5. Redefine validate_username RPC (Scoped)
-- Returns JSON object with { valid, error, canonical }
CREATE OR REPLACE FUNCTION validate_username(
  p_username TEXT,
  p_tenant_id UUID
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_canonical TEXT;
  v_exists BOOLEAN;
BEGIN
  -- 1. Format Check
  IF LENGTH(p_username) < 3 THEN
    RETURN jsonb_build_object('valid', false, 'error', 'Username must be at least 3 characters');
  END IF;
  
  IF LENGTH(p_username) > 20 THEN
     RETURN jsonb_build_object('valid', false, 'error', 'Username must be at most 20 characters');
  END IF;

  IF NOT p_username ~ '^[a-zA-Z0-9_.-]+$' THEN
     RETURN jsonb_build_object('valid', false, 'error', 'Username can only contain letters, numbers, dots, and underscores');
  END IF;

  -- 2. Scoped Existence Check
  v_canonical := LOWER(TRIM(p_username));
  
  SELECT EXISTS (
    SELECT 1 
    FROM user_identity 
    WHERE tenant_id = p_tenant_id 
      AND canonical_username = v_canonical
  ) INTO v_exists;

  IF v_exists THEN
     RETURN jsonb_build_object('valid', false, 'error', 'Username is already taken');
  END IF;

  -- 3. Success
  RETURN jsonb_build_object('valid', true, 'canonical', v_canonical);
END;
$$;

-- 6. Grant permissions (ensure authenticated users can call these)
GRANT SELECT ON user_identity TO authenticated;
GRANT EXECUTE ON FUNCTION username_exists(TEXT, UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION validate_username(TEXT, UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION username_exists(TEXT, UUID) TO service_role;
GRANT EXECUTE ON FUNCTION validate_username(TEXT, UUID) TO service_role;
