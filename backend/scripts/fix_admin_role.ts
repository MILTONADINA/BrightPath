// @ts-nocheck
import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
import path from 'path';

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
  await assignRole(user.id);
}

async function assignRole(userId: string) {
  // 2. Check existing roles
  const { data: roles, error: rolesError } = await supabase
    .from('user_roles')
    .select('*')
    .eq('user_id', userId);

  if (rolesError) {
    console.error('Error fetching roles:', rolesError);
    // If permission denied here too, we can attempt blind insert
    if (rolesError.code === '42501') {
      console.log(
        'Permission denied reading roles. Attempting blind insert...',
      );
    } else {
      process.exit(1);
    }
  } else {
    console.log('Current roles:', roles);
    const hasAdmin = roles?.some(
      (r) => r.role === 'admin' || r.role === 'school_admin',
    );
    if (hasAdmin) {
      console.log('Admin role already exists via check.');
      return;
    }
  }

  console.log('Adding admin role...');
  const { error: insertError } = await supabase.from('user_roles').insert({
    user_id: userId,
    role: 'admin', // Internal role name for School Admin
  });

  if (insertError) {
    console.error('Error inserting role:', insertError);
  } else {
    console.log('Admin role added successfully.');
  }
}

main();
