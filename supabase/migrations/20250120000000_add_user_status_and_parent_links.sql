-- Migration: Add User Status Management and Parent-Student Links
-- Created: 2025-01-20
-- Purpose: Fix critical P0 issues - user status management and parent-child linking

-- ============================================================================
-- 1. ADD USER STATUS TO PROFILES
-- ============================================================================

-- Create user_status enum
CREATE TYPE user_status AS ENUM ('invited', 'active', 'suspended', 'archived');

-- Add status column to profiles table
ALTER TABLE profiles
ADD COLUMN IF NOT EXISTS status user_status DEFAULT 'active' NOT NULL;

-- Add archived_at timestamp for soft deletes
ALTER TABLE profiles
ADD COLUMN IF NOT EXISTS archived_at TIMESTAMPTZ;

-- Add index for status queries
CREATE INDEX IF NOT EXISTS idx_profiles_status ON profiles(status);
CREATE INDEX IF NOT EXISTS idx_profiles_status_tenant ON profiles(status, tenant_id);

-- Update existing profiles to 'active' if null (migration safety)
UPDATE profiles SET status = 'active' WHERE status IS NULL;

-- ============================================================================
-- 2. CREATE PARENT-STUDENT LINKS TABLE
-- ============================================================================

-- Create explicit parent-student relationship table
CREATE TABLE IF NOT EXISTS parent_student_links (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  parent_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  relationship TEXT NOT NULL DEFAULT 'guardian', -- 'mother', 'father', 'guardian', 'other'
  is_primary BOOLEAN DEFAULT false, -- Primary contact for communications
  can_view_grades BOOLEAN DEFAULT true,
  can_view_attendance BOOLEAN DEFAULT true,
  can_view_fees BOOLEAN DEFAULT true,
  can_make_payments BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  created_by UUID REFERENCES profiles(id),
  UNIQUE(parent_id, student_id, tenant_id) -- One relationship per parent-student-tenant combo
);

-- Enable RLS
ALTER TABLE parent_student_links ENABLE ROW LEVEL SECURITY;

-- RLS Policy: Parents can only see their own links
CREATE POLICY "parent_student_links_parent_access" ON parent_student_links
  FOR SELECT
  USING (
    parent_id = auth.uid()
    OR
    tenant_id IN (SELECT tenant_id FROM user_roles WHERE user_id = auth.uid())
  );

-- RLS Policy: School staff can view links in their tenant
CREATE POLICY "parent_student_links_tenant_isolation" ON parent_student_links
  FOR ALL
  USING (tenant_id IN (SELECT tenant_id FROM user_roles WHERE user_id = auth.uid()));

-- Indexes for performance
CREATE INDEX IF NOT EXISTS idx_parent_student_links_parent ON parent_student_links(parent_id);
CREATE INDEX IF NOT EXISTS idx_parent_student_links_student ON parent_student_links(student_id);
CREATE INDEX IF NOT EXISTS idx_parent_student_links_tenant ON parent_student_links(tenant_id);
CREATE INDEX IF NOT EXISTS idx_parent_student_links_primary ON parent_student_links(parent_id, is_primary) WHERE is_primary = true;

-- ============================================================================
-- 3. MIGRATE EXISTING GUARDIAN DATA TO PARENT-STUDENT LINKS
-- ============================================================================

-- Migrate existing guardian relationships from students table (if any exist)
-- Only run if students table exists, has data, and has the required columns
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.tables WHERE table_name = 'students'
  ) AND EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'students' AND column_name = 'tenant_id'
  ) AND EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'students' AND column_name = 'guardian_email'
  ) THEN
    -- Only migrate if there's actual data to migrate
    IF EXISTS (SELECT 1 FROM students LIMIT 1) THEN
      INSERT INTO parent_student_links (parent_id, student_id, tenant_id, relationship, is_primary, created_at)
      SELECT
        p.id as parent_id,
        s.id as student_id,
        s.tenant_id,
        'guardian' as relationship,
        true as is_primary, -- First guardian is primary
        NOW() as created_at
      FROM students s
      INNER JOIN profiles p ON (
        p.email = s.guardian_email
        OR p.phone = s.guardian_phone
      )
      WHERE s.guardian_email IS NOT NULL OR s.guardian_phone IS NOT NULL
      ON CONFLICT (parent_id, student_id, tenant_id) DO NOTHING;
    END IF;
  END IF;
END $$;

-- ============================================================================
-- 4. ADD QUOTA ENFORCEMENT FUNCTIONS
-- ============================================================================

-- Function to check if quota allows operation (matches quotaService.ts)
CREATE OR REPLACE FUNCTION check_quota_available(
  p_tenant_id UUID,
  p_counter_key TEXT,
  p_increment INTEGER DEFAULT 1
)
RETURNS JSON AS $$
DECLARE
  v_current_count INTEGER;
  v_limit_value INTEGER;
  v_plan_code TEXT;
  v_within_limit BOOLEAN;
BEGIN
  -- Get current subscription plan
  SELECT plan_code INTO v_plan_code
  FROM tenant_subscription
  WHERE tenant_id = p_tenant_id AND status = 'active'
  LIMIT 1;

  -- Get current usage
  SELECT count_value INTO v_current_count
  FROM usage_counters
  WHERE tenant_id = p_tenant_id AND counter_key = p_counter_key
  LIMIT 1;

  -- Default to 0 if no counter exists
  v_current_count := COALESCE(v_current_count, 0);

  -- Get limit from plan entitlements
  SELECT limit_value INTO v_limit_value
  FROM tenant_entitlements
  WHERE tenant_id = p_tenant_id
    AND feature_key = p_counter_key
    AND is_enabled = true
  LIMIT 1;

  -- If no limit set, allow (unlimited)
  IF v_limit_value IS NULL THEN
    RETURN json_build_object(
      'allowed', true,
      'current_count', v_current_count,
      'limit', NULL,
      'within_limit', true
    );
  END IF;

  -- Check if increment would exceed limit
  v_within_limit := (v_current_count + p_increment) <= v_limit_value;

  RETURN json_build_object(
    'allowed', v_within_limit,
    'unlimited', v_limit_value IS NULL,
    'current', v_current_count,
    'limit', v_limit_value,
    'available', CASE WHEN v_limit_value IS NULL THEN NULL ELSE GREATEST(0, v_limit_value - v_current_count) END,
    'percentUsed', CASE WHEN v_limit_value IS NULL OR v_limit_value = 0 THEN 0 ELSE ROUND((v_current_count::NUMERIC / v_limit_value::NUMERIC) * 100, 2) END,
    'reason', CASE WHEN NOT v_within_limit THEN format('Quota limit reached. Current: %s, Limit: %s', v_current_count, v_limit_value) ELSE NULL END
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Grant execute to authenticated users
GRANT EXECUTE ON FUNCTION check_quota_available TO authenticated;

-- ============================================================================
-- 5. UPDATE RLS POLICIES TO RESPECT USER STATUS
-- ============================================================================

-- Update profiles RLS to exclude suspended/archived users
DROP POLICY IF EXISTS "profiles_tenant_isolation" ON profiles;
CREATE POLICY "profiles_tenant_isolation" ON profiles
  FOR ALL
  USING (
    tenant_id IN (SELECT tenant_id FROM user_roles WHERE user_id = auth.uid())
    AND status != 'archived' -- Archived users are hidden
  );

-- Allow users to see their own profile even if archived (for reactivation)
CREATE POLICY "profiles_own_profile" ON profiles
  FOR SELECT
  USING (id = auth.uid());

-- ============================================================================
-- COMMENTS
-- ============================================================================

COMMENT ON COLUMN profiles.status IS 'User account status: invited (not activated), active (normal), suspended (temporarily disabled), archived (soft deleted)';
COMMENT ON COLUMN profiles.archived_at IS 'Timestamp when user was archived (soft deleted)';
COMMENT ON TABLE parent_student_links IS 'Explicit relationships between parents and students with granular permissions';
COMMENT ON FUNCTION check_quota_available IS 'Checks if tenant has quota available for a given counter before allowing operation';

