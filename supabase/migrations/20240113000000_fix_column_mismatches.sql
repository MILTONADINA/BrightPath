-- ============================================================================
-- Fix Column Name Mismatches Between Frontend and Database
-- Handles cases where columns may already exist
-- ============================================================================

-- 1. Add onboarding_complete to profiles
DO $$ BEGIN
  ALTER TABLE profiles ADD COLUMN onboarding_complete BOOLEAN DEFAULT false;
EXCEPTION WHEN duplicate_column THEN NULL;
END $$;

-- 2. Add address to profiles
DO $$ BEGIN
  ALTER TABLE profiles ADD COLUMN address TEXT;
EXCEPTION WHEN duplicate_column THEN NULL;
END $$;

-- 3. Add employee_number to staff if it doesn't exist (alias for employee_id)
DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'staff' AND column_name = 'employee_number'
  ) AND EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'staff' AND column_name = 'employee_id'
  ) THEN
    ALTER TABLE staff ADD COLUMN employee_number TEXT;
    UPDATE staff SET employee_number = employee_id WHERE employee_number IS NULL;
  END IF;
END $$;

-- 4. Add tenant_id to students if missing
DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'students' AND column_name = 'tenant_id'
  ) THEN
    ALTER TABLE students ADD COLUMN tenant_id UUID;
    
    -- Populate from school_id -> schools -> tenant_id
    UPDATE students s
    SET tenant_id = sc.tenant_id
    FROM schools sc
    WHERE s.school_id = sc.id
    AND s.tenant_id IS NULL;
  END IF;
END $$;

-- 5. Add admission_date to students
DO $$ BEGIN
  ALTER TABLE students ADD COLUMN admission_date DATE;
  -- Copy from enrollment_date if it exists
  UPDATE students SET admission_date = enrollment_date::DATE WHERE admission_date IS NULL AND enrollment_date IS NOT NULL;
EXCEPTION WHEN duplicate_column THEN NULL;
END $$;

-- 6. Add guardian_relationship to students
DO $$ BEGIN
  ALTER TABLE students ADD COLUMN guardian_relationship TEXT;
EXCEPTION WHEN duplicate_column THEN NULL;
END $$;

-- 7. Add department_id to staff
DO $$ BEGIN
  ALTER TABLE staff ADD COLUMN department_id UUID;
EXCEPTION WHEN duplicate_column THEN NULL;
END $$;

-- 8. Add homeroom_teacher_id to class_sections
DO $$ BEGIN
  ALTER TABLE class_sections ADD COLUMN homeroom_teacher_id UUID;
EXCEPTION WHEN duplicate_column THEN NULL;
END $$;

-- 9. Add is_core to subjects
DO $$ BEGIN
  ALTER TABLE subjects ADD COLUMN is_core BOOLEAN DEFAULT false;
EXCEPTION WHEN duplicate_column THEN NULL;
END $$;

-- Grant permissions
GRANT SELECT, INSERT, UPDATE, DELETE ON students TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON staff TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON profiles TO authenticated;
