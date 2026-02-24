
import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.resolve(process.cwd(), '.env') });

const supabaseUrl = process.env.VITE_SUPABASE_URL;
const supabaseServiceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !supabaseServiceRoleKey) {
  console.error('Missing env vars');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseServiceRoleKey);

async function checkUser(email: string) {
  console.log(`Checking user: ${email}`);
  
  // 1. Auth User
  const { data: { users }, error: authError } = await supabase.auth.admin.listUsers({ page: 1, perPage: 1000 });
  const user = users.find(u => u.email === email);
  
  if (!user) {
    console.log('User not found in auth.users');
    return;
  }
  
  console.log('Auth Metadata:', user.user_metadata);
  
  // 2. Public Profile
  const { data: profile } = await supabase.from('profiles').select('*').eq('id', user.id).single();
  console.log('Profile:', profile);
  
  // 3. User Roles
  const { data: roles } = await supabase.from('user_roles').select('*').eq('user_id', user.id);
  console.log('User Roles:', roles);
  
  // 4. Org Users
  const { data: orgUsers } = await supabase.from('org_users').select('*').eq('user_id', user.id);
  console.log('Org Users:', orgUsers);
}


if (process.argv.includes('--list-all')) {
  supabase.auth.admin.listUsers().then(({ data: { users } }) => {
    console.log('All Users:', users.map(u => ({ email: u.email, id: u.id })));
  });
} else {
  checkUser('admin@test.schoolhub');
}
