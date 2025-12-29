-- Fix Assessments Table Schema
-- Add missing columns to support frontend requirements

ALTER TABLE assessments 
ADD COLUMN IF NOT EXISTS class_section_id UUID REFERENCES classes(id) ON DELETE CASCADE,
ADD COLUMN IF NOT EXISTS course_id UUID REFERENCES courses(id) ON DELETE SET NULL, -- Nullable as it might be subject-based
ADD COLUMN IF NOT EXISTS subject_id UUID REFERENCES subjects(id) ON DELETE SET NULL, -- Nullable as it might be course-based
ADD COLUMN IF NOT EXISTS passing_marks DECIMAL(5, 2),
ADD COLUMN IF NOT EXISTS status VARCHAR(50) DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'completed', 'archived')),
ADD COLUMN IF NOT EXISTS date DATE; -- Explicit exam date

-- Add indexes for performance
CREATE INDEX IF NOT EXISTS idx_assessments_class ON assessments(class_section_id);
CREATE INDEX IF NOT EXISTS idx_assessments_course ON assessments(course_id);
CREATE INDEX IF NOT EXISTS idx_assessments_subject ON assessments(subject_id);
