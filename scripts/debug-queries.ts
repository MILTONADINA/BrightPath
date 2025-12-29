
import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';

dotenv.config({ path: '.env.local' });

const supabaseUrl = process.env.VITE_SUPABASE_URL!;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;
const supabase = createClient(supabaseUrl, supabaseKey);

async function debugEnrollments() {
  console.log('Testing student_enrollments query...');
  const { data, error } = await supabase
    .from('student_enrollments')
    .select(`
      *,
      class_sections(
        id,
        name,
        grade_level_id
      ),
      academic_years(name, is_current)
    `)
    .limit(1);

  if (error) {
    console.error('Enrollment Query Error:', error);
  } else {
    console.log('Enrollment Query Success:', data);
  }

  console.log('Testing terms query...');
  const { data: terms, error: termError } = await supabase
    .from('terms')
    .select('id, name, number, is_current')
    .limit(1);

  if (termError) {
    console.error('Term Query Error:', termError);
  } else {
    console.log('Term Query Success:', terms);
  }
}

debugEnrollments();
