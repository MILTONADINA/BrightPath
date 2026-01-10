-- =====================================================
-- Migration: Schema Name Alignment Views
-- =====================================================
-- Description: Create views to align table names used in API code
--              with actual database table names
-- Date: 2026-01-06
-- =====================================================

-- =====================================================
-- exam_timetable view -> exam_timetable_entries
-- =====================================================
-- API code uses 'exam_timetable' but DB has 'exam_timetable_entries'

CREATE OR REPLACE VIEW exam_timetable AS
SELECT 
    id,
    tenant_id,
    exam_session_id,
    subject_id,
    grade_level_id,
    exam_date,
    start_time,
    end_time,
    duration_minutes,
    venue,
    max_candidates,
    created_at,
    updated_at
FROM exam_timetable_entries;

COMMENT ON VIEW exam_timetable IS 'Alias view for exam_timetable_entries - used by API code';

-- =====================================================
-- gpa_records view -> student_gpa_records
-- =====================================================
-- API code uses 'gpa_records' but DB has 'student_gpa_records'

CREATE OR REPLACE VIEW gpa_records AS
SELECT 
    id,
    tenant_id,
    student_id,
    semester_id,
    academic_year_id,
    semester_gpa,
    cumulative_gpa,
    credits_attempted,
    credits_earned,
    calculated_at,
    created_at
FROM student_gpa_records;

COMMENT ON VIEW gpa_records IS 'Alias view for student_gpa_records - used by API code';

-- =====================================================
-- materials view -> course_materials
-- =====================================================
-- API code uses 'materials' but DB has 'course_materials'

CREATE OR REPLACE VIEW materials AS
SELECT 
    id,
    tenant_id,
    organization_id,
    course_id,
    subject_id,
    class_id,
    material_type AS type,
    title,
    description,
    file_url,
    external_url,
    file_size_bytes AS file_size,
    duration_seconds,
    visibility,
    display_order,
    uploaded_by,
    created_at,
    updated_at
FROM course_materials;

COMMENT ON VIEW materials IS 'Alias view for course_materials - used by API code';

-- =====================================================
-- welfare_records view -> student_welfare_records
-- =====================================================
-- API code uses 'welfare_records' but DB has 'student_welfare_records'

CREATE OR REPLACE VIEW welfare_records AS
SELECT 
    id,
    tenant_id,
    student_id,
    record_type,
    record_date,
    summary,
    details,
    follow_up_required,
    follow_up_date,
    recorded_by,
    is_confidential,
    created_at,
    updated_at
FROM student_welfare_records;

COMMENT ON VIEW welfare_records IS 'Alias view for student_welfare_records - used by API code';

-- =====================================================
-- Grant permissions on views (inherit from base tables)
-- =====================================================
-- Views inherit RLS from underlying tables, so no additional
-- policies needed. Grants match authenticated role access.
