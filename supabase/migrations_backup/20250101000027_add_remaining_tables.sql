-- =====================================================
-- Migration #27: Add ALL Remaining Missing Tables
-- =====================================================
-- Purpose: Stop the 404 errors once and for all
-- Tables: user_accessibility_preferences
-- Fixes: analytics_events schema issues
-- =====================================================

-- 1. USER ACCESSIBILITY PREFERENCES TABLE
CREATE TABLE IF NOT EXISTS user_accessibility_preferences (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  high_contrast BOOLEAN DEFAULT false,
  font_size TEXT DEFAULT 'medium' CHECK (font_size IN ('small', 'medium', 'large', 'extra_large')),
  screen_reader_optimized BOOLEAN DEFAULT false,
  reduce_motion BOOLEAN DEFAULT false,
  keyboard_navigation BOOLEAN DEFAULT false,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(user_id)
);

CREATE INDEX IF NOT EXISTS idx_user_accessibility_user ON user_accessibility_preferences(user_id);

-- RLS
ALTER TABLE user_accessibility_preferences ENABLE ROW LEVEL SECURITY;

DO $$ 
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'user_accessibility_preferences' AND policyname = 'user_accessibility_own') THEN
    CREATE POLICY user_accessibility_own ON user_accessibility_preferences
      FOR ALL USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
  END IF;
END $$;

-- 2. FIX ANALYTICS_EVENTS - make sure tenant_id is nullable
DO $$
BEGIN
  -- Check if analytics_events exists and fix issues
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'analytics_events') THEN
    -- Make tenant_id nullable if it's not
    ALTER TABLE analytics_events ALTER COLUMN tenant_id DROP NOT NULL;
    
    -- Add event_data column if missing
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='analytics_events' AND column_name='event_data') THEN
      ALTER TABLE analytics_events ADD COLUMN event_data JSONB DEFAULT '{}';
    END IF;
  END IF;
END $$;

-- 3. Clean up any duplicate onboarding_state records
-- This fixes the 409 Conflict error
DELETE FROM onboarding_state a
WHERE a.ctid NOT IN (
  SELECT MIN(b.ctid)
  FROM onboarding_state b
  WHERE b.user_id = a.user_id
  AND b.persona = a.persona
);

-- Ensure unique constraint exists
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint 
    WHERE conname = 'onboarding_state_user_persona_unique'
  ) THEN
    ALTER TABLE onboarding_state 
    ADD CONSTRAINT onboarding_state_user_persona_unique UNIQUE(user_id, persona);
  END IF;
END $$;

-- Log completion
DO $$ BEGIN RAISE NOTICE 'Migration 27: All remaining tables added'; END $$;


