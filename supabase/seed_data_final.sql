
-- FINAL SQL SEED SCRIPT (v2)
BEGIN;

-- 1. Academic Year
INSERT INTO public.academic_years (id, tenant_id, name, start_date, end_date, is_current, status)
VALUES ('88888888-8888-8888-8888-888888888888', '11111111-1111-1111-1111-111111111111', '2024-2025', '2024-09-01', '2025-06-30', true, 'active')
ON CONFLICT (id) DO UPDATE SET status = 'active';

-- 2. Grade Level
INSERT INTO public.grade_levels (id, tenant_id, organization_id, name, code, level, education_level, is_active)
VALUES ('55555555-5555-5555-5555-555555555555', '11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-222222222222', 'Grade 10', 'G10', 10, 'secondary', true)
ON CONFLICT (id) DO UPDATE SET is_active = true;

-- 3. Class
INSERT INTO public.classes (id, tenant_id, organization_id, grade_level_id, academic_year_id, name, code, is_active)
VALUES ('66666666-6666-6666-6666-666666666666', '11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-222222222222', '55555555-5555-5555-5555-555555555555', '88888888-8888-8888-8888-888888888888', 'Class Alpha', 'ALPHA', true)
ON CONFLICT (id) DO UPDATE SET is_active = true;

-- 4. Section
INSERT INTO public.class_sections (id, tenant_id, class_id, grade_level_id, name, code, capacity, is_active)
VALUES ('77777777-7777-7777-7777-777777777777', '11111111-1111-1111-1111-111111111111', '66666666-6666-6666-6666-666666666666', '55555555-5555-5555-5555-555555555555', 'Section Alpha', 'S-ALPHA', 30, true)
ON CONFLICT (id) DO UPDATE SET is_active = true;

-- 5. Term
INSERT INTO public.terms (id, tenant_id, academic_year_id, name, number, start_date, end_date, is_current)
VALUES ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '11111111-1111-1111-1111-111111111111', '88888888-8888-8888-8888-888888888888', 'Term 1', 1, '2025-01-01', '2025-04-30', true)
ON CONFLICT (id) DO UPDATE SET is_current = true;

-- 6. Subject
INSERT INTO public.subjects (id, tenant_id, name, code, is_active)
VALUES ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', '11111111-1111-1111-1111-111111111111', 'Mathematics', 'MATH101', true)
ON CONFLICT (id) DO UPDATE SET is_active = true;

-- 7. Class Subject
INSERT INTO public.class_subjects (tenant_id, class_section_id, subject_id)
VALUES ('11111111-1111-1111-1111-111111111111', '77777777-7777-7777-7777-777777777777', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb')
ON CONFLICT (class_section_id, subject_id) DO NOTHING;

-- 8. Assessment
INSERT INTO public.assessments (id, tenant_id, term_id, subject_id, class_section_id, name, type, max_marks, due_date, workflow_status)
VALUES ('cccccccc-cccc-cccc-cccc-cccccccccccc', '11111111-1111-1111-1111-111111111111', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', '77777777-7777-7777-7777-777777777777', 'Mid-term Exam', 'exam', 100, '2025-02-15', 'released')
ON CONFLICT (id) DO UPDATE SET workflow_status = 'released';

-- 9. Student Profile (Ensure ID matches the user ID from auth/users)
INSERT INTO public.students (id, profile_id, tenant_id, organization_id, admission_number, enrollment_date, current_status, first_name, last_name, gender, date_of_birth, nationality)
VALUES ('d4549532-4f97-4226-b819-cd1c0f380f5e', 'd4549532-4f97-4226-b819-cd1c0f380f5e', '11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-222222222222', 'STU-001', CURRENT_DATE, 'active', 'Test', 'Student', 'other', '2010-01-01', 'US')
ON CONFLICT (id) DO UPDATE SET current_status = 'active';

-- 10. Student Enrollment
INSERT INTO public.student_enrollments (id, tenant_id, student_id, class_section_id, academic_year_id, grade_level_id, enrollment_date, status)
VALUES ('99999999-9999-9999-9999-999999999999', '11111111-1111-1111-1111-111111111111', 'd4549532-4f97-4226-b819-cd1c0f380f5e', '77777777-7777-7777-7777-777777777777', '88888888-8888-8888-8888-888888888888', '55555555-5555-5555-5555-555555555555', CURRENT_DATE, 'active')
ON CONFLICT (id) DO UPDATE SET status = 'active';

-- 11. Grade
INSERT INTO public.grades (id, tenant_id, student_id, subject_id, assessment_id, class_section_id, term_id, marks_obtained, max_marks, letter_grade, entered_by, entered_at)
VALUES ('dddddddd-dddd-dddd-dddd-dddddddddddd', '11111111-1111-1111-1111-111111111111', 'd4549532-4f97-4226-b819-cd1c0f380f5e', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'cccccccc-cccc-cccc-cccc-cccccccccccc', '77777777-7777-7777-7777-777777777777', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 85, 100, 'A', 'd4549532-4f97-4226-b819-cd1c0f380f5e', now())
ON CONFLICT (id) DO UPDATE SET marks_obtained = 85;

-- 12. Timetable
INSERT INTO public.timetables (id, tenant_id, organization_id, academic_year_id, name, type, effective_from, is_active)
VALUES ('eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee', '11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-222222222222', '88888888-8888-8888-8888-888888888888', 'Default Timetable', 'weekly', '2024-09-01', true)
ON CONFLICT (id) DO UPDATE SET is_active = true;

-- 13. Timetable Entry (teacher_id will be set via UPDATE after staff record is created)
INSERT INTO public.timetable_entries (id, tenant_id, timetable_id, class_section_id, subject_id, day_of_week, period_number, start_time, end_time, room)
VALUES ('eeeeeeee-eeee-eeee-eeee-eeeeeeeeeee1', '11111111-1111-1111-1111-111111111111', 'eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee', '77777777-7777-7777-7777-777777777777', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'monday', 1, '08:00', '08:40', 'Room 101')
ON CONFLICT (id) DO UPDATE SET room = 'Room 101';

-- 14. Update timetable entry with teacher (must run after E2E auth creates staff records)
-- This links the timetable entry to the teacher@test.schoolhub user's staff record
UPDATE public.timetable_entries 
SET teacher_id = (
  SELECT s.id FROM public.staff s 
  JOIN public.profiles p ON s.profile_id = p.id 
  WHERE p.email = 'teacher@test.schoolhub' 
  LIMIT 1
)
WHERE id = 'eeeeeeee-eeee-eeee-eeee-eeeeeeeeeee1' 
AND teacher_id IS NULL;

COMMIT;
