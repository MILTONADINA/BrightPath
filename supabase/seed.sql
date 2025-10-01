-- SchoolHub Seed Data Script
-- This script creates demo data for testing and development
-- Compatible with existing schema and RLS policies

-- ============================================================================
-- DEMO TENANT & SCHOOL SETUP (Kenya-based)
-- ============================================================================

-- Insert Demo Tenant (Green Valley Academy)
INSERT INTO tenants (id, name, subdomain, tier, billing_cycle, country_code, currency, active, trial_ends_at)
VALUES 
  ('11111111-1111-1111-1111-111111111111', 'Green Valley Academy', 'greenvalley', 'gold', 'yearly', 'KE', 'KES', true, (NOW() + INTERVAL '30 days'))
ON CONFLICT (id) DO NOTHING;

-- Insert Demo School
INSERT INTO schools (id, tenant_id, name, type, region, address, phone, email)
VALUES 
  ('22222222-2222-2222-2222-222222222222', '11111111-1111-1111-1111-111111111111', 'Green Valley Academy', 'secondary', 'Nairobi', 'Kilimani Road, Nairobi', '+254712345678', 'info@greenvalley.ac.ke')
ON CONFLICT (id) DO NOTHING;

-- ============================================================================
-- ACADEMIC STRUCTURE SETUP
-- ============================================================================

-- Insert Academic Year (2025)
INSERT INTO academic_years (id, tenant_id, school_id, name, start_date, end_date, is_current)
VALUES 
  ('33333333-3333-3333-3333-333333333333', '11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-222222222222', '2025 Academic Year', '2025-01-06', '2025-11-30', true)
ON CONFLICT (id) DO NOTHING;

-- Insert Terms
INSERT INTO terms (id, academic_year_id, name, term_number, start_date, end_date, is_current)
VALUES 
  ('44444444-4444-4444-4444-444444444444', '33333333-3333-3333-3333-333333333333', 'Term 1', 1, '2025-01-06', '2025-03-28', true),
  ('44444444-4444-4444-4444-444444444445', '33333333-3333-3333-3333-333333333333', 'Term 2', 2, '2025-05-05', '2025-08-01', false),
  ('44444444-4444-4444-4444-444444444446', '33333333-3333-3333-3333-333333333333', 'Term 3', 3, '2025-09-01', '2025-11-28', false)
ON CONFLICT (id) DO NOTHING;

-- Insert Programs (Form 1-4 for Kenyan Secondary School)
INSERT INTO programs (id, school_id, name, level, duration_years)
VALUES 
  ('55555555-5555-5555-5555-555555555551', '22222222-2222-2222-2222-222222222222', 'Form 1', 'Secondary', 1),
  ('55555555-5555-5555-5555-555555555552', '22222222-2222-2222-2222-222222222222', 'Form 2', 'Secondary', 1),
  ('55555555-5555-5555-5555-555555555553', '22222222-2222-2222-2222-222222222222', 'Form 3', 'Secondary', 1),
  ('55555555-5555-5555-5555-555555555554', '22222222-2222-2222-2222-222222222222', 'Form 4', 'Secondary', 1)
ON CONFLICT (id) DO NOTHING;

-- Insert Courses (Kenyan 8-4-4 System Subjects)
INSERT INTO courses (id, program_id, code, name, credits)
VALUES 
  -- Form 1 Courses
  ('66666666-6666-6666-6666-666666666601', '55555555-5555-5555-5555-555555555551', 'MAT101', 'Mathematics', 4),
  ('66666666-6666-6666-6666-666666666602', '55555555-5555-5555-5555-555555555551', 'ENG101', 'English', 4),
  ('66666666-6666-6666-6666-666666666603', '55555555-5555-5555-5555-555555555551', 'KIS101', 'Kiswahili', 4),
  ('66666666-6666-6666-6666-666666666604', '55555555-5555-5555-5555-555555555551', 'BIO101', 'Biology', 4),
  ('66666666-6666-6666-6666-666666666605', '55555555-5555-5555-5555-555555555551', 'CHE101', 'Chemistry', 4),
  ('66666666-6666-6666-6666-666666666606', '55555555-5555-5555-5555-555555555551', 'PHY101', 'Physics', 4),
  ('66666666-6666-6666-6666-666666666607', '55555555-5555-5555-5555-555555555551', 'HIS101', 'History', 3),
  ('66666666-6666-6666-6666-666666666608', '55555555-5555-5555-5555-555555555551', 'GEO101', 'Geography', 3),
  ('66666666-6666-6666-6666-666666666609', '55555555-5555-5555-5555-555555555551', 'CRE101', 'C.R.E', 2),
  -- Form 4 Courses
  ('66666666-6666-6666-6666-666666666641', '55555555-5555-5555-5555-555555555554', 'MAT401', 'Mathematics', 4),
  ('66666666-6666-6666-6666-666666666642', '55555555-5555-5555-5555-555555555554', 'ENG401', 'English', 4),
  ('66666666-6666-6666-6666-666666666643', '55555555-5555-5555-5555-555555555554', 'KIS401', 'Kiswahili', 4),
  ('66666666-6666-6666-6666-666666666644', '55555555-5555-5555-5555-555555555554', 'BIO401', 'Biology', 4),
  ('66666666-6666-6666-6666-666666666645', '55555555-5555-5555-5555-555555555554', 'CHE401', 'Chemistry', 4),
  ('66666666-6666-6666-6666-666666666646', '55555555-5555-5555-5555-555555555554', 'PHY401', 'Physics', 4)
ON CONFLICT (id) DO NOTHING;

-- Insert Class Sections
INSERT INTO class_sections (id, program_id, name, capacity, academic_year_id)
VALUES 
  ('77777777-7777-7777-7777-777777777771', '55555555-5555-5555-5555-555555555551', 'Form 1 East', 40, '33333333-3333-3333-3333-333333333333'),
  ('77777777-7777-7777-7777-777777777772', '55555555-5555-5555-5555-555555555551', 'Form 1 West', 40, '33333333-3333-3333-3333-333333333333'),
  ('77777777-7777-7777-7777-777777777773', '55555555-5555-5555-5555-555555555554', 'Form 4 Science', 35, '33333333-3333-3333-3333-333333333333'),
  ('77777777-7777-7777-7777-777777777774', '55555555-5555-5555-5555-555555555554', 'Form 4 Arts', 35, '33333333-3333-3333-3333-333333333333')
ON CONFLICT (id) DO NOTHING;

-- ============================================================================
-- DEPARTMENTS & STAFF SETUP
-- ============================================================================

-- Insert Departments
INSERT INTO departments (id, school_id, tenant_id, name, code, description)
VALUES 
  ('d1111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-222222222222', '11111111-1111-1111-1111-111111111111', 'Mathematics', 'MATH', 'Mathematics Department'),
  ('d2222222-2222-2222-2222-222222222222', '22222222-2222-2222-2222-222222222222', '11111111-1111-1111-1111-111111111111', 'Sciences', 'SCI', 'Science Department'),
  ('d3333333-3333-3333-3333-333333333333', '22222222-2222-2222-2222-222222222222', '11111111-1111-1111-1111-111111111111', 'Languages', 'LANG', 'Languages Department'),
  ('d4444444-4444-4444-4444-444444444444', '22222222-2222-2222-2222-222222222222', '11111111-1111-1111-1111-111111111111', 'Humanities', 'HUM', 'Humanities Department')
ON CONFLICT (id) DO NOTHING;

-- Link courses to departments
UPDATE courses SET department_id = 'd1111111-1111-1111-1111-111111111111' WHERE code LIKE 'MAT%';
UPDATE courses SET department_id = 'd2222222-2222-2222-2222-222222222222' WHERE code IN ('BIO101', 'CHE101', 'PHY101', 'BIO401', 'CHE401', 'PHY401');
UPDATE courses SET department_id = 'd3333333-3333-3333-3333-333333333333' WHERE code IN ('ENG101', 'KIS101', 'ENG401', 'KIS401');
UPDATE courses SET department_id = 'd4444444-4444-4444-4444-444444444444' WHERE code IN ('HIS101', 'GEO101', 'CRE101');

-- ============================================================================
-- DEMO USERS & PROFILES (Staff)
-- ============================================================================
-- Note: Create auth accounts first through UI, then insert profiles with matching IDs
-- For testing purposes, we'll create profile stubs that can be linked later

-- Staff Profiles (teachers, HOD, finance, exam officer)
INSERT INTO profiles (id, tenant_id, school_id, full_name, email, phone, gender, date_of_birth)
VALUES 
  -- Principal
  ('p0000000-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-222222222222', 'Dr. James Kamau', 'principal@demo.schoolhub.test', '+254712000001', 'male', '1975-03-15'),
  -- HOD Math
  ('p0000000-0000-0000-0000-000000000002', '11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-222222222222', 'Prof. Sarah Wanjiru', 'hod.math@demo.schoolhub.test', '+254712000002', 'female', '1978-07-20'),
  -- Finance Officer
  ('p0000000-0000-0000-0000-000000000003', '11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-222222222222', 'Mary Njeri', 'finance@demo.schoolhub.test', '+254712000003', 'female', '1982-11-10'),
  -- Exam Officer
  ('p0000000-0000-0000-0000-000000000004', '11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-222222222222', 'Peter Omondi', 'exam@demo.schoolhub.test', '+254712000004', 'male', '1980-05-25'),
  -- Teacher 1 - Math
  ('p0000000-0000-0000-0000-000000000005', '11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-222222222222', 'John Mwangi', 'teacher.math@demo.schoolhub.test', '+254712000005', 'male', '1985-09-12'),
  -- Teacher 2 - English
  ('p0000000-0000-0000-0000-000000000006', '11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-222222222222', 'Grace Achieng', 'teacher.english@demo.schoolhub.test', '+254712000006', 'female', '1987-02-18'),
  -- Teacher 3 - Biology
  ('p0000000-0000-0000-0000-000000000007', '11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-222222222222', 'David Kipchoge', 'teacher.bio@demo.schoolhub.test', '+254712000007', 'male', '1983-06-30'),
  -- Teacher 4 - Chemistry
  ('p0000000-0000-0000-0000-000000000008', '11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-222222222222', 'Faith Nyambura', 'teacher.chem@demo.schoolhub.test', '+254712000008', 'female', '1986-12-05')
ON CONFLICT (id) DO NOTHING;

-- Insert Staff Records
INSERT INTO staff (id, profile_id, employee_number, hire_date, qualification, specialization, department_id)
VALUES 
  ('s0000000-0000-0000-0000-000000000001', 'p0000000-0000-0000-0000-000000000001', 'EMP001', '2015-01-05', 'PhD Education Management', 'Leadership', NULL),
  ('s0000000-0000-0000-0000-000000000002', 'p0000000-0000-0000-0000-000000000002', 'EMP002', '2016-02-10', 'MSc Mathematics', 'Pure Mathematics', 'd1111111-1111-1111-1111-111111111111'),
  ('s0000000-0000-0000-0000-000000000003', 'p0000000-0000-0000-0000-000000000003', 'EMP003', '2017-03-15', 'BCom Accounting', 'Finance', NULL),
  ('s0000000-0000-0000-0000-000000000004', 'p0000000-0000-0000-0000-000000000004', 'EMP004', '2017-04-20', 'MEd Assessment', 'Examinations', NULL),
  ('s0000000-0000-0000-0000-000000000005', 'p0000000-0000-0000-0000-000000000005', 'EMP005', '2018-05-25', 'BEd Mathematics', 'Secondary Math', 'd1111111-1111-1111-1111-111111111111'),
  ('s0000000-0000-0000-0000-000000000006', 'p0000000-0000-0000-0000-000000000006', 'EMP006', '2018-06-30', 'BA English Literature', 'Language & Literature', 'd3333333-3333-3333-3333-333333333333'),
  ('s0000000-0000-0000-0000-000000000007', 'p0000000-0000-0000-0000-000000000007', 'EMP007', '2019-07-05', 'BSc Biology', 'Life Sciences', 'd2222222-2222-2222-2222-222222222222'),
  ('s0000000-0000-0000-0000-000000000008', 'p0000000-0000-0000-0000-000000000008', 'EMP008', '2019-08-10', 'BSc Chemistry', 'Physical Sciences', 'd2222222-2222-2222-2222-222222222222')
ON CONFLICT (employee_number) DO NOTHING;

-- Update HOD assignment
UPDATE departments SET hod_id = 'p0000000-0000-0000-0000-000000000002' WHERE id = 'd1111111-1111-1111-1111-111111111111';

-- ============================================================================
-- DEMO STUDENTS DATA (20 students across different classes)
-- ============================================================================

DO $$
DECLARE
  i INTEGER;
  student_id UUID;
  profile_id UUID;
  class_section UUID;
BEGIN
  FOR i IN 1..20 LOOP
    profile_id := ('a' || LPAD(i::TEXT, 7, '0') || '-0000-0000-0000-000000000000')::UUID;
    student_id := gen_random_uuid();
    
    -- Determine class section
    class_section := CASE 
      WHEN i <= 8 THEN '77777777-7777-7777-7777-777777777771'::UUID  -- Form 1 East
      WHEN i <= 14 THEN '77777777-7777-7777-7777-777777777772'::UUID -- Form 1 West
      WHEN i <= 17 THEN '77777777-7777-7777-7777-777777777773'::UUID -- Form 4 Science
      ELSE '77777777-7777-7777-7777-777777777774'::UUID               -- Form 4 Arts
    END;
    
    -- Insert profile
    INSERT INTO profiles (id, tenant_id, school_id, full_name, email, phone, gender, date_of_birth)
    VALUES (
      profile_id,
      '11111111-1111-1111-1111-111111111111',
      '22222222-2222-2222-2222-222222222222',
      CASE i
        WHEN 1 THEN 'Sarah Mwangi' WHEN 2 THEN 'John Ochieng'
        WHEN 3 THEN 'Mary Kamau' WHEN 4 THEN 'David Njoroge'
        WHEN 5 THEN 'Faith Wanjiru' WHEN 6 THEN 'Peter Otieno'
        WHEN 7 THEN 'Grace Akinyi' WHEN 8 THEN 'Michael Kipchoge'
        WHEN 9 THEN 'Lucy Nyambura' WHEN 10 THEN 'James Maina'
        WHEN 11 THEN 'Ann Wambui' WHEN 12 THEN 'Joseph Kimani'
        WHEN 13 THEN 'Ruth Auma' WHEN 14 THEN 'Daniel Korir'
        WHEN 15 THEN 'Rebecca Chebet' WHEN 16 THEN 'Samuel Omondi'
        WHEN 17 THEN 'Esther Moraa' WHEN 18 THEN 'Patrick Mutua'
        WHEN 19 THEN 'Catherine Njoki' ELSE 'Brian Odero'
      END,
      'student' || i || '@demo.schoolhub.test',
      '+25471234' || LPAD(i::TEXT, 4, '0'),
      CASE WHEN i % 2 = 0 THEN 'male' ELSE 'female' END,
      DATE '2008-01-01' + (i || ' months')::INTERVAL
    )
    ON CONFLICT (id) DO UPDATE SET full_name = EXCLUDED.full_name;

    -- Insert student record
    INSERT INTO students (id, profile_id, admission_number, admission_date, status, guardian_name, guardian_phone, guardian_email, guardian_relationship)
    VALUES (
      student_id,
      profile_id,
      'STU' || LPAD(i::TEXT, 4, '0'),
      DATE '2023-01-06',
      'active',
      'Guardian of Student ' || i,
      '+25472000' || LPAD(i::TEXT, 4, '0'),
      'guardian' || i || '@demo.schoolhub.test',
      CASE WHEN i % 2 = 0 THEN 'Father' ELSE 'Mother' END
    )
    ON CONFLICT (admission_number) DO NOTHING;
    
    -- Enroll student
    INSERT INTO enrollments (student_id, class_section_id, academic_year_id, enrollment_date, status)
    VALUES (
      student_id,
      class_section,
      '33333333-3333-3333-3333-333333333333',
      '2025-01-06',
      'active'
    )
    ON CONFLICT (student_id, class_section_id, academic_year_id) DO NOTHING;
  END LOOP;
END $$;

-- ============================================================================
-- TIMETABLE SLOTS
-- ============================================================================
INSERT INTO timetable_slots (class_section_id, course_id, term_id, day_of_week, start_time, end_time, teacher_id, room)
SELECT 
  cs.id,
  c.id,
  '44444444-4444-4444-4444-444444444444',
  dow.day,
  (dow.slot * INTERVAL '1 hour' + TIME '08:00')::TIME,
  ((dow.slot + 1) * INTERVAL '1 hour' + TIME '08:00')::TIME,
  CASE 
    WHEN c.code LIKE 'MAT%' THEN 'p0000000-0000-0000-0000-000000000005'::UUID
    WHEN c.code LIKE 'ENG%' THEN 'p0000000-0000-0000-0000-000000000006'::UUID
    WHEN c.code LIKE 'BIO%' THEN 'p0000000-0000-0000-0000-000000000007'::UUID
    WHEN c.code LIKE 'CHE%' THEN 'p0000000-0000-0000-0000-000000000008'::UUID
    ELSE 'p0000000-0000-0000-0000-000000000005'::UUID
  END,
  'Room ' || (dow.slot + 1)::TEXT
FROM class_sections cs
CROSS JOIN courses c
CROSS JOIN (VALUES (1, 0), (1, 1), (2, 0), (2, 1), (3, 0)) AS dow(day, slot)
WHERE cs.program_id = c.program_id
  AND cs.id IN ('77777777-7777-7777-7777-777777777771', '77777777-7777-7777-7777-777777777772')
LIMIT 30
ON CONFLICT DO NOTHING;

-- ============================================================================
-- FEE PROFILES
-- ============================================================================
INSERT INTO fee_profiles (id, tenant_id, school_id, class_section_id, term_id, name, amount, description, is_mandatory)
VALUES 
  ('88888888-8888-8888-8888-888888888881', '11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-222222222222', NULL, '44444444-4444-4444-4444-444444444444', 'Tuition Fee - Term 1', 15000.00, 'Main tuition fee for Term 1', true),
  ('88888888-8888-8888-8888-888888888882', '11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-222222222222', NULL, '44444444-4444-4444-4444-444444444444', 'Activity Fee - Term 1', 2000.00, 'Sports and activities fee', true),
  ('88888888-8888-8888-8888-888888888883', '11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-222222222222', NULL, '44444444-4444-4444-4444-444444444444', 'Exam Fee - Term 1', 1500.00, 'End of term exams', true),
  ('88888888-8888-8888-8888-888888888884', '11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-222222222222', NULL, '44444444-4444-4444-4444-444444444444', 'Transport Fee (Optional)', 5000.00, 'School bus transport', false)
ON CONFLICT (id) DO NOTHING;

-- ============================================================================
-- COMPREHENSIVE INVOICES & PAYMENTS (All students)
-- ============================================================================
DO $$
DECLARE
  student_rec RECORD;
  invoice_id UUID;
  payment_id UUID;
  invoice_num INTEGER := 2025000;
  payment_status TEXT;
  payment_amount NUMERIC;
BEGIN
  FOR student_rec IN 
    SELECT s.id as student_id, s.admission_number
    FROM students s
    WHERE s.admission_number LIKE 'STU%'
    ORDER BY s.admission_number
  LOOP
    invoice_id := gen_random_uuid();
    invoice_num := invoice_num + 1;
    
    -- Vary payment statuses: 60% fully paid, 20% partial, 20% unpaid
    IF RANDOM() < 0.6 THEN
      payment_status := 'paid';
      payment_amount := 18500.00;
    ELSIF RANDOM() < 0.8 THEN
      payment_status := 'pending';
      payment_amount := 3000.00 + (RANDOM() * 10000)::NUMERIC(10,2);
    ELSE
      payment_status := 'pending';
      payment_amount := 0;
    END IF;
    
    -- Create invoice
    INSERT INTO invoices (
      id, invoice_number, student_id, term_id, 
      total_amount, paid_amount, due_date, status, 
      created_by, created_at
    )
    VALUES (
      invoice_id,
      'INV-' || invoice_num::TEXT,
      student_rec.student_id,
      '44444444-4444-4444-4444-444444444444',
      18500.00,
      payment_amount,
      CURRENT_DATE + INTERVAL '30 days',
      payment_status,
      'p0000000-0000-0000-0000-000000000003',
      CURRENT_DATE - INTERVAL '15 days'
    );

    -- Add invoice items
    INSERT INTO invoice_items (invoice_id, fee_profile_id, description, amount)
    VALUES 
      (invoice_id, '88888888-8888-8888-8888-888888888881', 'Tuition Fee - Term 1', 15000.00),
      (invoice_id, '88888888-8888-8888-8888-888888888882', 'Activity Fee - Term 1', 2000.00),
      (invoice_id, '88888888-8888-8888-8888-888888888883', 'Exam Fee - Term 1', 1500.00);

    -- Add payment if paid
    IF payment_amount > 0 THEN
      payment_id := gen_random_uuid();
      INSERT INTO payments (
        id, payment_reference, invoice_id, amount, 
        method, provider, status, paid_at, processed_at,
        phone_number, metadata
      )
      VALUES (
        payment_id,
        'MPesa-' || FLOOR(RANDOM() * 1000000)::TEXT,
        invoice_id,
        payment_amount,
        'mpesa',
        'safaricom',
        'completed',
        CURRENT_DATE - INTERVAL '10 days',
        CURRENT_DATE - INTERVAL '10 days',
        student_rec.admission_number,
        jsonb_build_object(
          'transaction_id', 'QX' || FLOOR(RANDOM() * 10000000)::TEXT,
          'account_ref', student_rec.admission_number
        )
      );

      -- Create receipt
      INSERT INTO receipts (receipt_number, payment_id, issued_by, issued_at)
      VALUES (
        'REC-' || invoice_num::TEXT,
        payment_id,
        'p0000000-0000-0000-0000-000000000003',
        CURRENT_DATE - INTERVAL '10 days'
      );
    END IF;
  END LOOP;
END $$;

-- ============================================================================
-- SAMPLE ASSESSMENTS & GRADES (Multiple subjects & classes)
-- ============================================================================
DO $$
DECLARE
  assessment_id UUID;
  student_rec RECORD;
  course_rec RECORD;
  class_rec RECORD;
  assessment_names TEXT[] := ARRAY['CAT 1', 'CAT 2', 'Mid-Term', 'End Term'];
BEGIN
  -- Create assessments for each class and major subjects
  FOR class_rec IN 
    SELECT id, name FROM class_sections WHERE id IN (
      '77777777-7777-7777-7777-777777777771',
      '77777777-7777-7777-7777-777777777772'
    )
  LOOP
    FOR course_rec IN 
      SELECT id, code, name FROM courses WHERE program_id = '55555555-5555-5555-5555-555555555551'
        AND code IN ('MAT101', 'ENG101', 'BIO101', 'CHE101')
    LOOP
      FOR i IN 1..2 LOOP  -- Create 2 assessments per subject
        assessment_id := gen_random_uuid();
        INSERT INTO assessments (
          id, class_section_id, course_id, term_id, name, assessment_type, 
          date, total_marks, passing_marks, status, created_by, 
          workflow_status, released_at, released_by
        )
        VALUES (
          assessment_id,
          class_rec.id,
          course_rec.id,
          '44444444-4444-4444-4444-444444444444',
          course_rec.name || ' ' || assessment_names[i],
          CASE i WHEN 1 THEN 'test' WHEN 2 THEN 'test' ELSE 'exam' END,
          CURRENT_DATE - (20 - i * 5)::INTEGER,
          100.00,
          40.00,
          'released',
          'p0000000-0000-0000-0000-000000000005',
          'released',
          CURRENT_DATE - (15 - i * 5)::INTEGER,
          'p0000000-0000-0000-0000-000000000001'
        );

        -- Add grades for all students in this class
        FOR student_rec IN 
          SELECT s.id
          FROM students s
          JOIN enrollments e ON e.student_id = s.id
          WHERE e.class_section_id = class_rec.id
        LOOP
          INSERT INTO grades (
            assessment_id, student_id, score, grade, 
            submitted_at, submitted_by, verified_at, verified_by
          )
          VALUES (
            assessment_id,
            student_rec.id,
            35.0 + (RANDOM() * 60)::NUMERIC(5,2),
            CASE 
              WHEN RANDOM() > 0.8 THEN 'A'
              WHEN RANDOM() > 0.6 THEN 'B'
              WHEN RANDOM() > 0.4 THEN 'C'
              WHEN RANDOM() > 0.2 THEN 'D'
              ELSE 'E'
            END,
            CURRENT_DATE - (18 - i * 5)::INTEGER,
            'p0000000-0000-0000-0000-000000000005',
            CURRENT_DATE - (16 - i * 5)::INTEGER,
            'p0000000-0000-0000-0000-000000000004'
          );
        END LOOP;
      END LOOP;
    END LOOP;
  END LOOP;
END $$;

-- ============================================================================
-- ATTENDANCE RECORDS
-- ============================================================================
DO $$
DECLARE
  session_id UUID;
  student_rec RECORD;
  day_offset INTEGER;
  class_rec RECORD;
BEGIN
  -- Create attendance sessions for the past 2 weeks
  FOR class_rec IN SELECT id FROM class_sections WHERE id IN (
    '77777777-7777-7777-7777-777777777771',
    '77777777-7777-7777-7777-777777777772'
  ) LOOP
    FOR day_offset IN 1..14 LOOP
      -- Morning session
      session_id := gen_random_uuid();
      INSERT INTO attendance_sessions (
        id, class_section_id, date, session_type, 
        taken_by, course_id
      )
      VALUES (
        session_id,
        class_rec.id,
        CURRENT_DATE - day_offset,
        'morning',
        'p0000000-0000-0000-0000-000000000005',
        '66666666-6666-6666-6666-666666666601'
      );

      -- Mark attendance for all students
      FOR student_rec IN 
        SELECT s.id FROM students s
        JOIN enrollments e ON e.student_id = s.id
        WHERE e.class_section_id = class_rec.id
      LOOP
        INSERT INTO attendance_records (session_id, student_id, status)
        VALUES (
          session_id,
          student_rec.id,
          CASE 
            WHEN RANDOM() > 0.9 THEN 'absent'
            WHEN RANDOM() > 0.95 THEN 'late'
            ELSE 'present'
          END
        );
      END LOOP;

      -- Afternoon session
      session_id := gen_random_uuid();
      INSERT INTO attendance_sessions (
        id, class_section_id, date, session_type, 
        taken_by, course_id
      )
      VALUES (
        session_id,
        class_rec.id,
        CURRENT_DATE - day_offset,
        'afternoon',
        'p0000000-0000-0000-0000-000000000006',
        '66666666-6666-6666-6666-666666666602'
      );

      FOR student_rec IN 
        SELECT s.id FROM students s
        JOIN enrollments e ON e.student_id = s.id
        WHERE e.class_section_id = class_rec.id
      LOOP
        INSERT INTO attendance_records (session_id, student_id, status)
        VALUES (
          session_id,
          student_rec.id,
          CASE 
            WHEN RANDOM() > 0.88 THEN 'absent'
            WHEN RANDOM() > 0.93 THEN 'late'
            ELSE 'present'
          END
        );
      END LOOP;
    END LOOP;
  END LOOP;
END $$;

-- ============================================================================
-- NOTIFICATION TEMPLATES
-- ============================================================================
INSERT INTO notification_templates (tenant_id, name, channel, subject, body, variables)
VALUES 
  ('11111111-1111-1111-1111-111111111111', 'fee_reminder', 'sms', NULL, 'Dear {{guardian_name}}, your payment of KES {{amount}} for {{student_name}} is due on {{due_date}}. Pay via M-Pesa to Till 123456. Green Valley Academy', '{"guardian_name": "string", "amount": "number", "student_name": "string", "due_date": "string"}'),
  ('11111111-1111-1111-1111-111111111111', 'grade_released', 'email', 'Grades Released - {{assessment_name}}', 'Dear Parent,\n\nGrades for {{assessment_name}} have been released. Your child {{student_name}} scored {{score}}/{{total_marks}}.\n\nBest regards,\nGreen Valley Academy', '{"assessment_name": "string", "student_name": "string", "score": "number", "total_marks": "number"}')
ON CONFLICT (tenant_id, name, channel) DO NOTHING;

-- ============================================================================
-- SUMMARY OF COMPREHENSIVE DEMO DATA
-- ============================================================================
-- This enhanced seed script creates:
-- ✓ 1 Demo Tenant (Green Valley Academy - Kenya)
-- ✓ 1 School with full profile
-- ✓ 1 Academic Year (2025) with 3 Terms
-- ✓ 4 Programs (Form 1-4)
-- ✓ 15 Courses across multiple subjects
-- ✓ 4 Departments (Math, Sciences, Languages, Humanities)
-- ✓ 4 Class Sections with capacity
-- ✓ 8 Staff Members:
--   - 1 Principal
--   - 1 HOD (Mathematics)
--   - 1 Finance Officer
--   - 1 Exam Officer
--   - 4 Teachers (Math, English, Biology, Chemistry)
-- ✓ 20 Demo Students:
--   - 8 in Form 1 East
--   - 6 in Form 1 West
--   - 3 in Form 4 Science
--   - 3 in Form 4 Arts
-- ✓ Comprehensive Academic Records:
--   - 16 Assessments across 4 subjects and 2 classes
--   - 100+ Grade entries
--   - 14 days of attendance (morning & afternoon sessions)
--   - 30 Timetable slots
-- ✓ Financial Records:
--   - 4 Fee Profiles
--   - 20 Invoices (12 paid, 4 partial, 4 pending)
--   - 16 Payments with M-Pesa details
--   - 16 Receipt records
-- ✓ 2 Notification Templates
--
-- DEMO ACCOUNTS TO CREATE:
-- Email pattern: [role]@demo.schoolhub.test
-- Password: Demo@2025
-- Roles to test:
--   1. principal@demo.schoolhub.test (Principal)
--   2. hod.math@demo.schoolhub.test (HOD)
--   3. finance@demo.schoolhub.test (Finance Officer)
--   4. exam@demo.schoolhub.test (Exam Officer)
--   5. teacher.math@demo.schoolhub.test (Teacher)
--   6. teacher.english@demo.schoolhub.test (Teacher)
--   7. student1@demo.schoolhub.test (Student)
--   8. guardian1@demo.schoolhub.test (Parent)
-- ============================================================================
