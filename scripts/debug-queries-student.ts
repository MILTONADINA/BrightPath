
import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';

dotenv.config({ path: '.env.local' });

const supabaseUrl = process.env.VITE_SUPABASE_URL!;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;
const supabase = createClient(supabaseUrl, supabaseKey);

const studentId = 'd4549532-4f97-4226-b819-cd1c0f380f5e';
const testTenantId = '11111111-1111-1111-1111-111111111111';

async function debugAllQueries() {
  console.log('--- Debugging Student Profile Query ---');
  const profileQuery = await supabase
    .from('students')
    .select(`
      id,
      admission_number,
      student_enrollments(
        id,
        class_section_id,
        class_sections(
          id,
          name,
          grade_levels(name)
        )
      )
    `)
    .eq('id', studentId)
    .maybeSingle();
  console.log('Profile Result:', JSON.stringify(profileQuery, null, 2));

  console.log('\n--- Debugging Assignments Query ---');
  const assignmentsQuery = await supabase
    .from('assessments')
    .select(`
      id,
      name,
      description,
      due_date,
      max_marks,
      workflow_status,
      subjects!inner(
        id,
        name,
        code
      )
    `)
    .eq('class_section_id', '77777777-7777-7777-7777-777777777777')
    .eq('tenant_id', testTenantId);
  console.log('Assignments Result:', JSON.stringify(assignmentsQuery, null, 2));

  console.log('\n--- Debugging Recent Grades Query ---');
  const gradesQuery = await supabase
    .from('grades')
    .select(`
      id,
      marks_obtained,
      letter_grade,
      subjects(id, name, code),
      assessments!inner(
        id,
        name,
        max_marks,
        due_date
      )
    `)
    .eq('student_id', studentId)
    .limit(5);
  console.log('Grades Result:', JSON.stringify(gradesQuery, null, 2));
}

debugAllQueries().catch(console.error);
