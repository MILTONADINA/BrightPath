
import { createClient } from '@supabase/supabase-js';
import { existsSync } from 'fs';
import dotenv from 'dotenv';
import path from 'path';

// Load environment variables
const envPath = existsSync(path.resolve(process.cwd(), '.env.local'))
  ? path.resolve(process.cwd(), '.env.local')
  : path.resolve(process.cwd(), '.env');

dotenv.config({ path: envPath });

const supabaseUrl = process.env.VITE_SUPABASE_URL;
const supabaseAnonKey = process.env.VITE_SUPABASE_PUBLISHABLE_KEY || process.env.VITE_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseAnonKey) {
  console.error('Missing VITE_SUPABASE_URL or VITE_SUPABASE_PUBLISHABLE_KEY');
  process.exit(1);
}

// Create client with ANON key (to simulate real user login)
const supabase = createClient(supabaseUrl, supabaseAnonKey);

async function checkStudentAccess() {
  console.log('Authenticating as student...');
  const { data: { session }, error: authError } = await supabase.auth.signInWithPassword({
    email: 'student@test.schoolhub',
    password: 'Test@2025!'
  });

  if (authError) {
    console.error('Auth failed:', authError);
    return;
  }

  console.log(`Authenticated as user: ${session?.user.id}`);

  // Check Profile
  console.log('\nChecking "profiles" table access...');
  const { data: profile, error: profileError } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', session?.user.id)
    .single();
  
  if (profileError) console.error('Profile Access Error:', profileError);
  else console.log('Profile found:', profile ? 'YES' : 'NO', profile?.id);

  // Check Students Table
  console.log('\nChecking "students" table access...');
  const { data: students, error: studentError, count } = await supabase
    .from('students')
    .select('*', { count: 'exact' })
    .eq('profile_id', session?.user.id);

  if (studentError) {
    console.error('Students Access Error:', studentError);
  } else {
    console.log(`Students found: ${students?.length}`);
    if (students?.length === 0) {
      console.warn('WARNING: No student records found. RLS might be hiding them.');
    } else {
      console.log('Student record:', students?.[0]);
    }
  }
}

checkStudentAccess();
