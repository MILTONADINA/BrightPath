/* eslint-disable no-console */
import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
import path from 'path';
import { existsSync } from 'fs';

// Load environment
const envPath = existsSync(path.resolve(process.cwd(), '../.env.local'))
  ? path.resolve(process.cwd(), '../.env.local')
  : path.resolve(process.cwd(), '../.env');
dotenv.config({ path: envPath });

const supabaseUrl = process.env.VITE_SUPABASE_URL || 'http://localhost:54321';
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;

const supabase = createClient(supabaseUrl, supabaseKey);

async function checkTeacherAuth() {
  console.log('Checking teacher user...');

  // 1. Get teacher user from auth
  const {
    data: { users },
    error: listError,
  } = await supabase.auth.admin.listUsers();
  const teacherUser = users?.find((u) => u.email === 'teacher@test.schoolhub');

  if (!teacherUser) {
    console.log('❌ Teacher user NOT found in auth.users');
    return;
  }

  console.log('✓ Teacher user found:', teacherUser.id);

  // 2. Check profiles table
  const { data: profile, error: profileError } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', teacherUser.id)
    .single();

  if (profileError) {
    console.log('❌ Profile error:', profileError.message);
  } else {
    console.log('✓ Profile exists:', {
      id: profile?.id,
      email: profile?.email,
      tenant_id: profile?.tenant_id,
      school_id: profile?.school_id,
      onboarding_complete: profile?.onboarding_complete,
    });
  }

  // 3. Check user_roles table
  const { data: roles, error: rolesError } = await supabase
    .from('user_roles')
    .select('*')
    .eq('user_id', teacherUser.id);

  if (rolesError) {
    console.log('❌ user_roles error:', rolesError.message);
  } else if (roles && roles.length > 0) {
    console.log('✓ user_roles found:', roles);
  } else {
    console.log('❌ user_roles is EMPTY for teacher user!');
  }

  // 4. Try to sign in as teacher and check what roles they can see
  console.log('\n--- Simulating teacher login ---');
  const { data: signInData, error: signInError } =
    await supabase.auth.signInWithPassword({
      email: 'teacher@test.schoolhub',
      password: 'Test@2025!',
    });

  if (signInError) {
    console.log('❌ Sign-in error:', signInError.message);
    return;
  }

  console.log('✓ Signed in as teacher');

  // 5. Now check what user_roles the authenticated teacher can see
  const { data: selfRoles, error: selfRolesError } = await supabase
    .from('user_roles')
    .select('*')
    .eq('user_id', signInData.user.id);

  if (selfRolesError) {
    console.log('❌ RLS blocked self-roles query:', selfRolesError.message);
  } else if (selfRoles && selfRoles.length > 0) {
    console.log('✓ Teacher can see their own roles:', selfRoles);
  } else {
    console.log('❌ Teacher CANNOT see any roles (RLS or data issue)');
  }

  await supabase.auth.signOut();
}

checkTeacherAuth().catch(console.error);
