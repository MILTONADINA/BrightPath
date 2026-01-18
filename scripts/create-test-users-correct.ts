
import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';

dotenv.config({ path: '.env.local' });

const supabaseUrl = process.env.VITE_SUPABASE_URL!;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;
console.log('Connecting to:', supabaseUrl);
console.log('Key starts with:', supabaseKey.substring(0, 10));
const supabase = createClient(supabaseUrl, supabaseKey);

async function checkErr(name: string, { error }: { error: { message?: string } | null }) {
  if (error) {
    console.error(`! ${name} Error:`, JSON.stringify(error, null, 2));
    process.exit(1);
  }
  console.log(`✓ ${name} Success`);
}

async function createTestData() {
  console.log('Starting FINAL (v4) error-checked test data seeding...');

  const testTenantId = '11111111-1111-1111-1111-111111111111';
  const testSchoolId = '22222222-2222-2222-2222-222222222222';
  const academicYearId = '88888888-8888-8888-8888-888888888888';
  const gradeLevelId = '55555555-5555-5555-5555-555555555555';
  const classId = '66666666-6666-6666-6666-666666666666';
  const sectionId = '77777777-7777-7777-7777-777777777777';
  const termId = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
  const studentId = '33333333-3333-3333-3333-333333333333';
  const subjectId = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb';
  const userId = studentId;

  // 1. Academic Year
  await checkErr('Academic Year', await supabase.from('academic_years').upsert({
    id: academicYearId,
    tenant_id: testTenantId,
    name: '2024-2025',
    start_date: '2024-09-01',
    end_date: '2025-06-30',
    is_current: true,
    status: 'active'
  }, { onConflict: 'id' }));

  // 2. Grade Level
  await checkErr('Grade Level', await supabase.from('grade_levels').upsert({
    id: gradeLevelId,
    tenant_id: testTenantId,
    organization_id: testSchoolId,
    name: 'Grade 10',
    code: 'G10',
    level: 10,
    education_level: 'secondary',
    is_active: true
  }, { onConflict: 'id' }));

  // 3. Class
  await checkErr('Class', await supabase.from('classes').upsert({
    id: classId,
    tenant_id: testTenantId,
    organization_id: testSchoolId,
    grade_level_id: gradeLevelId,
    academic_year_id: academicYearId,
    name: 'Class Alpha',
    code: 'ALPHA',
    is_active: true
  }, { onConflict: 'id' }));

  // 4. Section
  await checkErr('Section', await supabase.from('class_sections').upsert({
    id: sectionId,
    tenant_id: testTenantId,
    class_id: classId,
    grade_level_id: gradeLevelId,
    name: 'Section Alpha',
    code: 'S-ALPHA',
    capacity: 30,
    is_active: true
  }, { onConflict: 'id' }));

  // 5. Term
  await checkErr('Term', await supabase.from('terms').upsert({
    id: termId,
    tenant_id: testTenantId,
    academic_year_id: academicYearId,
    name: 'Term 1',
    number: 1,
    start_date: '2025-01-01',
    end_date: '2025-04-30',
    is_current: true
  }, { onConflict: 'id' }));

  // 6. Subject
  await checkErr('Subject', await supabase.from('subjects').upsert({
    id: subjectId,
    tenant_id: testTenantId,
    name: 'Mathematics',
    code: 'MATH101',
    is_active: true
  }, { onConflict: 'id' }));

  // 7. Class Subject
  await checkErr('Class Subject', await supabase.from('class_subjects').upsert({
    tenant_id: testTenantId,
    class_section_id: sectionId,
    subject_id: subjectId
  }));

  // 8. Assessment
  const assessmentId = 'cccccccc-cccc-cccc-cccc-cccccccccccc';
  await checkErr('Assessment', await supabase.from('assessments').upsert({
    id: assessmentId,
    tenant_id: testTenantId,
    term_id: termId,
    subject_id: subjectId,
    class_section_id: sectionId,
    name: 'Mid-term Exam',
    type: 'exam',
    max_marks: 100,
    due_date: '2025-02-15',
    workflow_status: 'released'
  }, { onConflict: 'id' }));

  // 9. Student Enrollment
  await checkErr('Student Enrollment', await supabase.from('student_enrollments').upsert({
    id: '99999999-9999-9999-9999-999999999999',
    tenant_id: testTenantId,
    student_id: studentId,
    class_section_id: sectionId,
    academic_year_id: academicYearId,
    enrollment_date: new Date().toISOString().split('T')[0],
    status: 'active'
  }, { onConflict: 'id' }));

  // 10. Grade
  await checkErr('Grade', await supabase.from('grades').upsert({
    id: 'dddddddd-dddd-dddd-dddd-dddddddddddd',
    tenant_id: testTenantId,
    student_id: studentId,
    subject_id: subjectId,
    assessment_id: assessmentId,
    class_section_id: sectionId,
    term_id: termId,
    marks_obtained: 85,
    max_marks: 100,
    letter_grade: 'A',
    is_released: true,
    entered_by: userId
  }, { onConflict: 'id' }));

  // 11. Timetable Entry
  await checkErr('Timetable Entry', await supabase.from('timetable_entries').upsert({
    tenant_id: testTenantId,
    timetable_id: 'eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee',
    class_section_id: sectionId,
    subject_id: subjectId,
    day_of_week: 'monday',
    period_number: 1,
    start_time: '08:00',
    end_time: '08:40',
    room: 'Room 101'
  }, { onConflict: 'id' }));

  console.log('✓ Seeding complete!');
}

createTestData().catch(err => console.error('Seeding Failed:', err));
