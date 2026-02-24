const { createClient } = require('@supabase/supabase-js');
const dotenv = require('dotenv');
const path = require('path');

// Load env from root
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const supabaseUrl = process.env.VITE_SUPABASE_URL;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !serviceRoleKey) {
  console.error('Missing Supabase URL or Service Role Key');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, serviceRoleKey, {
  auth: {
    autoRefreshToken: false,
    persistSession: false,
  },
});

async function main() {
  const email = 'admin@test.schoolhub';
  console.log(`Checking user: ${email}`);

  // 1. Get User ID from Auth Admin
  console.log('Listing users via auth.admin...');
  const { data, error: listError } = await supabase.auth.admin.listUsers();

  if (listError) {
    console.error('Error listing users:', listError);
    process.exit(1);
  }

  const user = data.users.find((u) => u.email === email);

  if (!user) {
    console.error('User not found in auth system!');
    process.exit(1);
  }

  console.log('Found user ID:', user.id);

  // 2. Check and Insert Role
  const { data: roles, error: rolesError } = await supabase
    .from('user_roles')
    .select('*')
    .eq('user_id', user.id);

  if (rolesError) {
    console.log('Role read error:', rolesError.message);
    // Proceed to insert anyway if read fails (blind upsert logic)
  } else {
    const hasAdmin =
      roles &&
      roles.some((r) => r.role === 'admin' || r.role === 'school_admin');
    if (hasAdmin) {
      console.log('Admin role already exists.');
      return;
    }
  }

  console.log('Adding admin role...');
  const { error: insertError } = await supabase.from('user_roles').insert({
    user_id: user.id,
    role: 'admin', // Internal role name for School Admin
  });

  if (insertError) {
    console.error('Error inserting role:', insertError);
  } else {
    console.log('Admin role added successfully.');
  }
}

main();
