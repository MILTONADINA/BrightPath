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
-- DEMO USERS & PROFILES
-- ============================================================================
-- Note: These profiles need corresponding auth.users entries created via Supabase Auth
-- For testing, you'll need to sign up users through the UI, then update their profile IDs here

-- Demo Principal Profile (create after signup)
-- INSERT INTO profiles (id, tenant_id, school_id, full_name, email, phone, gender)
-- VALUES ('user-id-from-auth', '11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-222222222222', 'Principal James Kamau', 'principal@greenvalley.ac.ke', '+254712000001', 'male');

-- ============================================================================
-- DEMO STUDENTS DATA (with fake profiles)
-- ============================================================================
-- Note: In production, students would have proper auth.users entries
-- For demo purposes, we'll create profile stubs

DO $$
DECLARE
  student_profile_ids UUID[] := ARRAY[
    'a0000000-0000-0000-0000-000000000001'::UUID,
    'a0000000-0000-0000-0000-000000000002'::UUID,
    'a0000000-0000-0000-0000-000000000003'::UUID,
    'a0000000-0000-0000-0000-000000000004'::UUID,
    'a0000000-0000-0000-0000-000000000005'::UUID,
    'a0000000-0000-0000-0000-000000000006'::UUID,
    'a0000000-0000-0000-0000-000000000007'::UUID,
    'a0000000-0000-0000-0000-000000000008'::UUID,
    'a0000000-0000-0000-0000-000000000009'::UUID,
    'a0000000-0000-0000-0000-000000000010'::UUID
  ];
  student_names TEXT[] := ARRAY[
    'Sarah Mwangi',
    'John Ochieng',
    'Mary Kamau',
    'David Njoroge',
    'Faith Wanjiru',
    'Peter Otieno',
    'Grace Akinyi',
    'Michael Kipchoge',
    'Lucy Nyambura',
    'James Maina'
  ];
  student_emails TEXT[] := ARRAY[
    'sarah.mwangi@student.greenvalley.ac.ke',
    'john.ochieng@student.greenvalley.ac.ke',
    'mary.kamau@student.greenvalley.ac.ke',
    'david.njoroge@student.greenvalley.ac.ke',
    'faith.wanjiru@student.greenvalley.ac.ke',
    'peter.otieno@student.greenvalley.ac.ke',
    'grace.akinyi@student.greenvalley.ac.ke',
    'michael.kipchoge@student.greenvalley.ac.ke',
    'lucy.nyambura@student.greenvalley.ac.ke',
    'james.maina@student.greenvalley.ac.ke'
  ];
  guardian_names TEXT[] := ARRAY[
    'Jane Mwangi',
    'Peter Ochieng',
    'Grace Kamau',
    'James Njoroge',
    'Ruth Wanjiru',
    'Paul Otieno',
    'Rose Akinyi',
    'Daniel Kipchoge',
    'Alice Nyambura',
    'Joseph Maina'
  ];
  guardian_phones TEXT[] := ARRAY[
    '+254712345001',
    '+254712345002',
    '+254712345003',
    '+254712345004',
    '+254712345005',
    '+254712345006',
    '+254712345007',
    '+254712345008',
    '+254712345009',
    '+254712345010'
  ];
  i INTEGER;
BEGIN
  -- Insert student profiles (without auth.users - demo only)
  FOR i IN 1..10 LOOP
    -- Insert profile (bypassing RLS for seeding)
    INSERT INTO profiles (id, tenant_id, school_id, full_name, email, phone, gender, date_of_birth)
    VALUES (
      student_profile_ids[i],
      '11111111-1111-1111-1111-111111111111',
      '22222222-2222-2222-2222-222222222222',
      student_names[i],
      student_emails[i],
      guardian_phones[i],
      CASE WHEN i % 2 = 0 THEN 'male' ELSE 'female' END,
      DATE '2008-01-01' + (i || ' years')::INTERVAL
    )
    ON CONFLICT (id) DO NOTHING;

    -- Insert student record
    INSERT INTO students (id, profile_id, admission_number, admission_date, status, guardian_name, guardian_phone, guardian_relationship)
    VALUES (
      gen_random_uuid(),
      student_profile_ids[i],
      'STU' || LPAD(i::TEXT, 4, '0'),
      DATE '2023-01-06',
      'active',
      guardian_names[i],
      guardian_phones[i],
      CASE WHEN i % 2 = 0 THEN 'Father' ELSE 'Mother' END
    )
    ON CONFLICT (admission_number) DO NOTHING;
  END LOOP;
END $$;

-- ============================================================================
-- ENROLLMENTS (Link students to classes)
-- ============================================================================
INSERT INTO enrollments (student_id, class_section_id, academic_year_id, enrollment_date, status)
SELECT 
  s.id,
  CASE 
    WHEN ROW_NUMBER() OVER (ORDER BY s.admission_number) <= 5 THEN '77777777-7777-7777-7777-777777777771'::UUID -- Form 1 East
    ELSE '77777777-7777-7777-7777-777777777772'::UUID -- Form 1 West
  END,
  '33333333-3333-3333-3333-333333333333'::UUID,
  '2025-01-06'::DATE,
  'active'
FROM students s
WHERE s.admission_number LIKE 'STU%'
ON CONFLICT (student_id, class_section_id, academic_year_id) DO NOTHING;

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
-- SAMPLE INVOICES & PAYMENTS
-- ============================================================================
DO $$
DECLARE
  student_rec RECORD;
  invoice_id UUID;
  payment_id UUID;
  invoice_num INTEGER := 1000;
BEGIN
  FOR student_rec IN 
    SELECT s.id as student_id, s.admission_number
    FROM students s
    WHERE s.admission_number LIKE 'STU%'
    LIMIT 5
  LOOP
    invoice_id := gen_random_uuid();
    invoice_num := invoice_num + 1;
    
    -- Create invoice
    INSERT INTO invoices (id, invoice_number, student_id, term_id, total_amount, paid_amount, due_date, status)
    VALUES (
      invoice_id,
      'INV-2025-' || invoice_num::TEXT,
      student_rec.student_id,
      '44444444-4444-4444-4444-444444444444',
      18500.00, -- Tuition + Activity + Exam
      CASE WHEN invoice_num % 2 = 0 THEN 18500.00 ELSE 5000.00 END, -- Some fully paid, some partial
      DATE '2025-02-15',
      CASE WHEN invoice_num % 2 = 0 THEN 'paid' ELSE 'pending' END
    );

    -- Add invoice items
    INSERT INTO invoice_items (invoice_id, fee_profile_id, description, amount)
    VALUES 
      (invoice_id, '88888888-8888-8888-8888-888888888881', 'Tuition Fee - Term 1', 15000.00),
      (invoice_id, '88888888-8888-8888-8888-888888888882', 'Activity Fee - Term 1', 2000.00),
      (invoice_id, '88888888-8888-8888-8888-888888888883', 'Exam Fee - Term 1', 1500.00);

    -- Add payment if invoice is paid
    IF invoice_num % 2 = 0 THEN
      payment_id := gen_random_uuid();
      INSERT INTO payments (id, payment_reference, invoice_id, amount, method, status, paid_at)
      VALUES (
        payment_id,
        'PAY-' || invoice_num::TEXT,
        invoice_id,
        18500.00,
        'mpesa',
        'completed',
        NOW() - INTERVAL '5 days'
      );

      -- Create receipt
      INSERT INTO receipts (receipt_number, payment_id)
      VALUES ('REC-2025-' || invoice_num::TEXT, payment_id);
    END IF;
  END LOOP;
END $$;

-- ============================================================================
-- SAMPLE ASSESSMENTS & GRADES
-- ============================================================================
DO $$
DECLARE
  assessment_id UUID;
  class_section_id UUID := '77777777-7777-7777-7777-777777777771';
  course_id UUID := '66666666-6666-6666-6666-666666666601'; -- Math
  student_rec RECORD;
BEGIN
  -- Create Math CAT 1 assessment
  assessment_id := gen_random_uuid();
  INSERT INTO assessments (id, class_section_id, course_id, term_id, name, assessment_type, date, total_marks, passing_marks, status)
  VALUES (
    assessment_id,
    class_section_id,
    course_id,
    '44444444-4444-4444-4444-444444444444',
    'Mathematics CAT 1',
    'test',
    DATE '2025-02-15',
    100.00,
    40.00,
    'released'
  );

  -- Add grades for students in Form 1 East
  FOR student_rec IN 
    SELECT s.id
    FROM students s
    JOIN enrollments e ON e.student_id = s.id
    WHERE e.class_section_id = class_section_id
    LIMIT 5
  LOOP
    INSERT INTO grades (assessment_id, student_id, score, grade, submitted_at, verified_at)
    VALUES (
      assessment_id,
      student_rec.id,
      45.0 + (RANDOM() * 40)::NUMERIC(5,2), -- Random score between 45-85
      CASE 
        WHEN RANDOM() > 0.7 THEN 'A'
        WHEN RANDOM() > 0.4 THEN 'B'
        ELSE 'C'
      END,
      NOW() - INTERVAL '3 days',
      NOW() - INTERVAL '1 day'
    );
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
-- SUMMARY
-- ============================================================================
-- This seed script creates:
-- ✓ 1 Demo Tenant (Green Valley Academy - Kenya)
-- ✓ 1 School
-- ✓ 1 Academic Year with 3 Terms
-- ✓ 4 Programs (Form 1-4)
-- ✓ 15 Courses (various subjects)
-- ✓ 4 Class Sections
-- ✓ 10 Demo Students with profiles
-- ✓ Enrollments linking students to classes
-- ✓ 4 Fee Profiles
-- ✓ 5 Sample Invoices (some paid, some pending)
-- ✓ 1 Sample Assessment with grades
-- ✓ 2 Notification Templates
-- ============================================================================
