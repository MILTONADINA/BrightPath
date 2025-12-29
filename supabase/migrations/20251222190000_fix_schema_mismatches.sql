-- Migration: Fix Schema Mismatches for E2E Tests
-- Align notifications and student_enrollments with current codebase expectations

-- 1. Fix notifications table
DO $$ 
BEGIN
    -- Rename columns if they exist under old names
    IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'notifications' AND column_name = 'user_id') THEN
        ALTER TABLE notifications RENAME COLUMN user_id TO recipient_id;
    END IF;
    
    IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'notifications' AND column_name = 'title') THEN
        ALTER TABLE notifications RENAME COLUMN title TO subject;
    END IF;
    
    IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'notifications' AND column_name = 'message') THEN
        ALTER TABLE notifications RENAME COLUMN message TO body;
    END IF;

    -- Add missing columns
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'notifications' AND column_name = 'channel') THEN
        ALTER TABLE notifications ADD COLUMN channel TEXT DEFAULT 'in_app';
    END IF;

    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'notifications' AND column_name = 'status') THEN
        ALTER TABLE notifications ADD COLUMN status TEXT DEFAULT 'pending';
    END IF;

    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'notifications' AND column_name = 'sent_at') THEN
        ALTER TABLE notifications ADD COLUMN sent_at TIMESTAMPTZ;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'notifications' AND column_name = 'error') THEN
        ALTER TABLE notifications ADD COLUMN error TEXT;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'notifications' AND column_name = 'template_id') THEN
        ALTER TABLE notifications ADD COLUMN template_id UUID;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'notifications' AND column_name = 'metadata') THEN
        ALTER TABLE notifications ADD COLUMN metadata JSONB DEFAULT '{}'::jsonb;
    END IF;
END $$;

-- 2. Fix student_enrollments table
DO $$
BEGIN
    -- Rename class_id to class_section_id if it exists
    IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'student_enrollments' AND column_name = 'class_id') THEN
        -- Safely handle FK constraint if it exists
        DECLARE
            constraint_name TEXT;
        BEGIN
            SELECT conname INTO constraint_name
            FROM pg_constraint 
            WHERE conrelid = 'student_enrollments'::regclass 
              AND confrelid = 'classes'::regclass;
            
            IF constraint_name IS NOT NULL THEN
                EXECUTE 'ALTER TABLE student_enrollments DROP CONSTRAINT ' || constraint_name;
            END IF;
        END;

        ALTER TABLE student_enrollments RENAME COLUMN class_id TO class_section_id;
        
        -- Add NEW FK constraint to class_sections if the table exists
        IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'class_sections') THEN
            ALTER TABLE student_enrollments 
            ADD CONSTRAINT student_enrollments_class_section_id_fkey 
            FOREIGN KEY (class_section_id) REFERENCES class_sections(id) ON DELETE CASCADE;
        END IF;
    END IF;
END $$;

-- 3. Fix student_enrollments status constraint
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'student_enrollments_status_check') THEN
        ALTER TABLE student_enrollments DROP CONSTRAINT student_enrollments_status_check;
    END IF;
    
    ALTER TABLE student_enrollments ADD CONSTRAINT student_enrollments_status_check 
    CHECK (status = ANY (ARRAY['enrolled'::text, 'active'::text, 'withdrawn'::text, 'graduated'::text, 'promoted'::text, 'completed'::text]));
END $$;

-- 4. Fix class_sections and relationship to grade_levels
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'class_sections' AND column_name = 'grade_level_id') THEN
        ALTER TABLE class_sections ADD COLUMN grade_level_id UUID;
    END IF;

    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'grade_levels') THEN
        IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'class_sections_grade_level_id_fkey') THEN
            ALTER TABLE class_sections 
            ADD CONSTRAINT class_sections_grade_level_id_fkey 
            FOREIGN KEY (grade_level_id) REFERENCES grade_levels(id) ON DELETE SET NULL;
        END IF;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'class_sections' AND column_name = 'class_id') THEN
        ALTER TABLE class_sections ADD COLUMN class_id UUID;
        
        IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'classes') THEN
            ALTER TABLE class_sections 
            ADD CONSTRAINT class_sections_class_id_fkey 
            FOREIGN KEY (class_id) REFERENCES classes(id) ON DELETE CASCADE;
        END IF;
    END IF;
END $$;

-- 5. Fix assessments table (Missing subjects and class relationships)
DO $$
BEGIN
    -- Add subject_id if it doesn't exist
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'assessments' AND column_name = 'subject_id') THEN
        ALTER TABLE assessments ADD COLUMN subject_id UUID;
        
        IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'subjects') THEN
            ALTER TABLE assessments 
            ADD CONSTRAINT assessments_subject_id_fkey 
            FOREIGN KEY (subject_id) REFERENCES subjects(id) ON DELETE CASCADE;
        END IF;
    END IF;

    -- Add class_section_id if it doesn't exist
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'assessments' AND column_name = 'class_section_id') THEN
        ALTER TABLE assessments ADD COLUMN class_section_id UUID;
        
        IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'class_sections') THEN
            ALTER TABLE assessments 
            ADD CONSTRAINT assessments_class_section_id_fkey 
            FOREIGN KEY (class_section_id) REFERENCES class_sections(id) ON DELETE CASCADE;
        END IF;
    END IF;
    
    -- Add workflow_status if it doesn't exist
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'assessments' AND column_name = 'workflow_status') THEN
        ALTER TABLE assessments ADD COLUMN workflow_status TEXT DEFAULT 'draft';
    END IF;
    
    -- Add description if it doesn't exist
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'assessments' AND column_name = 'description') THEN
        ALTER TABLE assessments ADD COLUMN description TEXT;
    END IF;
END $$;

-- 6. Fix timetable_entries table
DO $$
BEGIN
    -- Rename class_id to class_section_id if it exists
    IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'timetable_entries' AND column_name = 'class_id') THEN
        -- Safely handle FK constraint if it exists
        DECLARE
            constraint_name TEXT;
        BEGIN
            SELECT conname INTO constraint_name
            FROM pg_constraint 
            WHERE conrelid = 'timetable_entries'::regclass 
              AND confrelid = 'classes'::regclass;
            
            IF constraint_name IS NOT NULL THEN
                EXECUTE 'ALTER TABLE timetable_entries DROP CONSTRAINT ' || constraint_name;
            END IF;
        END;

        ALTER TABLE timetable_entries RENAME COLUMN class_id TO class_section_id;
        
        -- Add NEW FK constraint to class_sections
        IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'class_sections') THEN
            ALTER TABLE timetable_entries 
            ADD CONSTRAINT timetable_entries_class_section_id_fkey 
            FOREIGN KEY (class_section_id) REFERENCES class_sections(id) ON DELETE CASCADE;
        END IF;
    END IF;
END $$;

-- 7. Fix grades table (Rename class_id to class_section_id)
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'grades' AND column_name = 'class_id') THEN
        -- Safely handle FK constraint if it exists
        DECLARE
            constraint_name TEXT;
        BEGIN
            SELECT conname INTO constraint_name
            FROM pg_constraint 
            WHERE conrelid = 'grades'::regclass 
              AND confrelid = 'classes'::regclass;
            
            IF constraint_name IS NOT NULL THEN
                EXECUTE 'ALTER TABLE grades DROP CONSTRAINT ' || constraint_name;
            END IF;
        END;

        ALTER TABLE grades RENAME COLUMN class_id TO class_section_id;
        
        -- Add NEW FK constraint to class_sections
        IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'class_sections') THEN
            ALTER TABLE grades 
            ADD CONSTRAINT grades_class_section_id_fkey 
            FOREIGN KEY (class_section_id) REFERENCES class_sections(id) ON DELETE CASCADE;
        END IF;
    END IF;
END $$;

-- 8. Fix class_subjects table (Fresh Start)
DROP TABLE IF EXISTS class_subjects CASCADE;
CREATE TABLE class_subjects (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
    class_section_id UUID NOT NULL REFERENCES class_sections(id) ON DELETE CASCADE,
    subject_id UUID NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
    teacher_id UUID REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ DEFAULT now(),
    UNIQUE (class_section_id, subject_id)
);
ALTER TABLE class_subjects ENABLE ROW LEVEL SECURITY;
-- Simple RLS for now
CREATE POLICY "class_subjects_tenant_policy" ON class_subjects USING (tenant_id IN (SELECT get_user_tenants()));

-- 9. Fix audit columns defaults in grades
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'grades' AND column_name = 'entered_at') THEN
        ALTER TABLE grades ALTER COLUMN entered_at SET DEFAULT now();
    END IF;
    
    IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'grades' AND column_name = 'created_at') THEN
        ALTER TABLE grades ALTER COLUMN created_at SET DEFAULT now();
    END IF;

    IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'grades' AND column_name = 'updated_at') THEN
        ALTER TABLE grades ALTER COLUMN updated_at SET DEFAULT now();
    END IF;
END $$;
