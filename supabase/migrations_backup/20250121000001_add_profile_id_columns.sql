-- =====================================================
-- Migration: Add profile_id to students table
-- =====================================================
-- Description: Links students records to auth profiles for dashboard lookup
-- Date: 2025-12-21
-- =====================================================

-- Add profile_id column to students table
ALTER TABLE students ADD COLUMN IF NOT EXISTS profile_id UUID REFERENCES profiles(id);

-- Create index for profile lookups
CREATE INDEX IF NOT EXISTS idx_students_profile ON students(profile_id) WHERE profile_id IS NOT NULL;

-- Also ensure staff has profile_id for teacher dashboard lookups
ALTER TABLE staff ADD COLUMN IF NOT EXISTS profile_id UUID REFERENCES profiles(id);
CREATE INDEX IF NOT EXISTS idx_staff_profile ON staff(profile_id) WHERE profile_id IS NOT NULL;
