
import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
import path from 'path';

// Load environment variables
dotenv.config({ path: path.resolve(process.cwd(), '.env.local') });

const supabaseUrl = process.env.VITE_SUPABASE_URL;
const _supabaseKey = process.env.VITE_SUPABASE_ANON_KEY;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !serviceRoleKey) {
  console.error('Missing Supabase env vars (URL or Service Role Key)');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, serviceRoleKey);

async function checkFinanceUser() {
  console.log('Checking finance user data...');

  // 1. Check Auth User
  const { data: { users }, error: listError } = await supabase.auth.admin.listUsers();
  
  if (listError) {
    console.error('Error listing users:', listError);
    return;
  }

  const financeUser = users.find(u => u.email === 'finance@test.schoolhub');
  
  if (!financeUser) {
    console.error('❌ Finance User (finance@test.schoolhub) NOT FOUND in Auth!');
    return;
  }
  
  console.log(`✅ Found Auth User: ${financeUser.id} (${financeUser.email})`);
  console.log(`   Email Confirmed: ${financeUser.email_confirmed_at}`);

  // 2. Check Profile
  const { data: profile, error: profileError } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', financeUser.id)
    .single();

  if (profileError) {
    console.error('❌ Error fetching profile:', profileError);
  } else if (!profile) {
    console.error('❌ Profile NOT FOUND for finance user!');
  } else {
    console.log('✅ Found Profile:', profile);
  }

  // 3. Check Roles
  const { data: roles, error: rolesError } = await supabase
    .from('user_roles')
    .select('*')
    .eq('user_id', financeUser.id);

  if (rolesError) {
    console.error('❌ Error fetching roles:', rolesError);
  } else if (!roles || roles.length === 0) {
    console.error('❌ NO ROLES found for finance user!');
  } else {
    console.log('✅ Found Roles:', roles);
  }
}

checkFinanceUser();
