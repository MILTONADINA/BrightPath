-- ============================================================================
-- Fix Onboarding and Country Presets Schema
-- Adds missing columns and fixes RLS recursion
-- ============================================================================

-- ============================================================================
-- 1. FIX onboarding_state TABLE - Add missing columns
-- ============================================================================

-- Add user_id column (frontend queries by user, not just tenant)
ALTER TABLE IF EXISTS onboarding_state 
  ADD COLUMN IF NOT EXISTS user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE;

-- Add persona column (for role-specific onboarding flows)
ALTER TABLE IF EXISTS onboarding_state 
  ADD COLUMN IF NOT EXISTS persona TEXT;

-- Add total_steps column
ALTER TABLE IF EXISTS onboarding_state 
  ADD COLUMN IF NOT EXISTS total_steps INTEGER DEFAULT 5;

-- Add skipped_steps column
ALTER TABLE IF EXISTS onboarding_state 
  ADD COLUMN IF NOT EXISTS skipped_steps JSONB DEFAULT '[]';

-- Add correlation_id column
ALTER TABLE IF EXISTS onboarding_state 
  ADD COLUMN IF NOT EXISTS correlation_id UUID;

-- Add started_at column
ALTER TABLE IF EXISTS onboarding_state 
  ADD COLUMN IF NOT EXISTS started_at TIMESTAMPTZ DEFAULT now();

-- Add last_updated_at column
ALTER TABLE IF EXISTS onboarding_state 
  ADD COLUMN IF NOT EXISTS last_updated_at TIMESTAMPTZ DEFAULT now();

-- Drop the old unique constraint on tenant_id only
ALTER TABLE IF EXISTS onboarding_state DROP CONSTRAINT IF EXISTS onboarding_state_tenant_id_key;

-- Create index on user_id for faster lookups
CREATE INDEX IF NOT EXISTS idx_onboarding_state_user_id ON onboarding_state(user_id);

-- Create unique constraint on user_id + persona (one onboarding per user per role)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'onboarding_state_user_id_persona_key'
  ) THEN
    -- First make tenant_id nullable since we now key on user_id
    ALTER TABLE onboarding_state ALTER COLUMN tenant_id DROP NOT NULL;
    ALTER TABLE onboarding_state ADD CONSTRAINT onboarding_state_user_id_persona_key UNIQUE(user_id, persona);
  END IF;
EXCEPTION WHEN OTHERS THEN NULL;
END $$;

-- ============================================================================
-- 2. FIX country_presets TABLE - Add name column alias
-- ============================================================================

-- The table has country_name but frontend queries for name
-- Add a generated column or just rename for simplicity
ALTER TABLE IF EXISTS country_presets 
  ADD COLUMN IF NOT EXISTS name TEXT;

-- Update name from country_name for existing rows
UPDATE country_presets SET name = country_name WHERE name IS NULL;

-- ============================================================================
-- 3. FIX user_roles RLS - Prevent recursion
-- ============================================================================

-- The issue is that user_roles policies call current_tenant_id()
-- which queries profiles, which might trigger RLS checks back
-- We need to use a simpler policy that just checks auth.uid() directly

-- Drop existing potentially recursive policies
DROP POLICY IF EXISTS "user_roles_select" ON user_roles;
DROP POLICY IF EXISTS "user_roles_insert" ON user_roles;
DROP POLICY IF EXISTS "user_roles_update" ON user_roles;
DROP POLICY IF EXISTS "user_roles_delete" ON user_roles;
DROP POLICY IF EXISTS "user_roles_user_isolation" ON user_roles;
DROP POLICY IF EXISTS "user_roles_view_tenant" ON user_roles;
DROP POLICY IF EXISTS "tenant_isolation" ON user_roles;

-- Create simple policies that don't recurse
-- Users can always see their own roles
CREATE POLICY "user_roles_own_access" ON user_roles
  FOR ALL
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

-- Service role has full access
CREATE POLICY "user_roles_service_access" ON user_roles
  FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

-- ============================================================================
-- 4. FIX onboarding_state RLS
-- ============================================================================

-- Drop existing policy
DROP POLICY IF EXISTS "onboarding_state_tenant_isolation" ON onboarding_state;

-- Add user-based access policy
CREATE POLICY "onboarding_state_user_access" ON onboarding_state
  FOR ALL
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

-- Service role has full access  
CREATE POLICY "onboarding_state_service_access" ON onboarding_state
  FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

-- ============================================================================
-- 5. FIX username_identities - ensure proper policy
-- ============================================================================

-- Drop existing potentially problematic policy
DROP POLICY IF EXISTS "username_identities_user_isolation" ON username_identities;

-- Create simple user-based policy
CREATE POLICY "username_identities_user_access" ON username_identities
  FOR ALL
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

-- Service role has full access
CREATE POLICY "username_identities_service_access" ON username_identities
  FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

-- ============================================================================
-- 6. INSERT default country presets if missing
-- ============================================================================

INSERT INTO country_presets (country_code, country_name, name, currency, timezone, phone_prefix)
VALUES 
  ('KE', 'Kenya', 'Kenya', 'KES', 'Africa/Nairobi', '+254'),
  ('TZ', 'Tanzania', 'Tanzania', 'TZS', 'Africa/Dar_es_Salaam', '+255'),
  ('UG', 'Uganda', 'Uganda', 'UGX', 'Africa/Kampala', '+256'),
  ('RW', 'Rwanda', 'Rwanda', 'RWF', 'Africa/Kigali', '+250'),
  ('ET', 'Ethiopia', 'Ethiopia', 'ETB', 'Africa/Addis_Ababa', '+251'),
  ('NG', 'Nigeria', 'Nigeria', 'NGN', 'Africa/Lagos', '+234'),
  ('GH', 'Ghana', 'Ghana', 'GHS', 'Africa/Accra', '+233'),
  ('ZA', 'South Africa', 'South Africa', 'ZAR', 'Africa/Johannesburg', '+27'),
  ('EG', 'Egypt', 'Egypt', 'EGP', 'Africa/Cairo', '+20'),
  ('MA', 'Morocco', 'Morocco', 'MAD', 'Africa/Casablanca', '+212')
ON CONFLICT (country_code) DO UPDATE SET name = EXCLUDED.country_name;

-- ============================================================================
-- 7. GRANT permissions
-- ============================================================================

GRANT SELECT, INSERT, UPDATE, DELETE ON onboarding_state TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON country_presets TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON username_identities TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON user_roles TO authenticated;
