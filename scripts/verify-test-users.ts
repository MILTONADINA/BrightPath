/**
 * Verify Test Users Script
 * Checks if test users have proper profiles with tenant_id and school_id
 */

import { createClient } from '@supabase/supabase-js';
import { config } from 'dotenv';
import { existsSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

// Load environment variables
const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const projectRoot = join(__dirname, '..');

const envLocalPath = join(projectRoot, '.env.local');
const envPath = join(projectRoot, '.env');

if (existsSync(envLocalPath)) {
  config({ path: envLocalPath });
} else if (existsSync(envPath)) {
  config({ path: envPath });
} else {
  config();
}

const SUPABASE_URL = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL || '';
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || '';

if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
  console.error('Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY');
  process.exit(1);
}

const supabaseAdmin = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
  auth: {
    autoRefreshToken: false,
    persistSession: false
  }
});

const TEST_USER_EMAILS = [
  'platform.admin@test.schoolhub',
  'owner@test.schoolhub',
  'principal@test.schoolhub',
  'admin@test.schoolhub',
  'exam.officer@test.schoolhub',
  'finance@test.schoolhub',
  'hod@test.schoolhub',
  'teacher@test.schoolhub',
  'parent@test.schoolhub',
  'student@test.schoolhub',
];

async function verifyTestUsers() {
  console.log('\n=== Verifying Test Users ===\n');

  let totalUsers = 0;
  let usersWithProfiles = 0;
  let usersWithTenant = 0;
  let usersWithSchool = 0;
  let usersWithRoles = 0;
  const issues: string[] = [];

  for (const email of TEST_USER_EMAILS) {
    totalUsers++;

    // Get auth user
    const { data: authUsers, error: authError } = await supabaseAdmin.auth.admin.listUsers();
    if (authError) {
      console.error(`Error fetching auth users: ${authError.message}`);
      continue;
    }

    const authUser = authUsers.users.find(u => u.email === email);
    if (!authUser) {
      issues.push(`❌ ${email}: Auth user not found`);
      continue;
    }

    // Check profile
    const { data: profile, error: profileError } = await supabaseAdmin
      .from('profiles')
      .select('id, tenant_id, school_id, full_name, email')
      .eq('id', authUser.id)
      .maybeSingle();

    if (profileError && profileError.code !== 'PGRST116') {
      issues.push(`❌ ${email}: Profile query error - ${profileError.message}`);
      continue;
    }

    if (!profile) {
      issues.push(`❌ ${email}: Profile not found`);
      continue;
    }

    usersWithProfiles++;

    // Check tenant_id
    if (!profile.tenant_id) {
      issues.push(`⚠️  ${email}: Missing tenant_id`);
    } else {
      usersWithTenant++;
    }

    // Check school_id
    if (!profile.school_id) {
      issues.push(`⚠️  ${email}: Missing school_id`);
    } else {
      usersWithSchool++;
    }

    // Check roles
    const { data: roles, error: rolesError } = await supabaseAdmin
      .from('user_roles')
      .select('role, tenant_id, school_id')
      .eq('user_id', authUser.id);

    if (rolesError) {
      issues.push(`⚠️  ${email}: Roles query error - ${rolesError.message}`);
    } else if (!roles || roles.length === 0) {
      issues.push(`⚠️  ${email}: No roles assigned`);
    } else {
      usersWithRoles++;
      console.log(`✅ ${email}: Profile OK, ${roles.length} role(s)`);
    }
  }

  console.log('\n=== Summary ===');
  console.log(`Total test users: ${totalUsers}`);
  console.log(`Users with profiles: ${usersWithProfiles}`);
  console.log(`Users with tenant_id: ${usersWithTenant}`);
  console.log(`Users with school_id: ${usersWithSchool}`);
  console.log(`Users with roles: ${usersWithRoles}`);

  if (issues.length > 0) {
    console.log('\n=== Issues Found ===');
    issues.forEach(issue => console.log(issue));
    console.log('\n⚠️  Some test users need to be fixed. Run: npx tsx scripts/create-test-users.ts');
    process.exit(1);
  } else {
    console.log('\n✅ All test users are properly configured!');
    process.exit(0);
  }
}

verifyTestUsers().catch(error => {
  console.error('Error verifying test users:', error);
  process.exit(1);
});

