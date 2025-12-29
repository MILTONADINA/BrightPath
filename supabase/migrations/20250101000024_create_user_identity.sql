-- =====================================================
-- Migration #24: Create user_identity Table
-- =====================================================
-- Purpose: Add missing user_identity table for username-based auth
-- Used by: AuthContext, usernameAuth.ts, BulkUserImportDialog
-- =====================================================

CREATE TABLE IF NOT EXISTS user_identity (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  tenant_id UUID REFERENCES tenants(id) ON DELETE CASCADE,
  username TEXT NOT NULL,
  display_name TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  CONSTRAINT unique_username UNIQUE(username),
  CONSTRAINT unique_user_id UNIQUE(user_id)
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_user_identity_user_id ON user_identity(user_id);
CREATE INDEX IF NOT EXISTS idx_user_identity_username ON user_identity(username);
CREATE INDEX IF NOT EXISTS idx_user_identity_tenant ON user_identity(tenant_id);

-- RLS
ALTER TABLE user_identity ENABLE ROW LEVEL SECURITY;

-- Policies
DO $$ 
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'user_identity' AND policyname = 'user_identity_select_own') THEN
    CREATE POLICY user_identity_select_own ON user_identity
      FOR SELECT USING (user_id = auth.uid());
  END IF;
  
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'user_identity' AND policyname = 'user_identity_insert_own') THEN
    CREATE POLICY user_identity_insert_own ON user_identity
      FOR INSERT WITH CHECK (user_id = auth.uid());
  END IF;
  
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'user_identity' AND policyname = 'user_identity_update_own') THEN
    CREATE POLICY user_identity_update_own ON user_identity
      FOR UPDATE USING (user_id = auth.uid());
  END IF;
END $$;

-- Trigger for updated_at
DROP TRIGGER IF EXISTS update_user_identity_updated_at ON user_identity;
CREATE TRIGGER update_user_identity_updated_at
  BEFORE UPDATE ON user_identity
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();


