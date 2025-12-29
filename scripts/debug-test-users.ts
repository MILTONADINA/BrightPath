import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
import path from 'path';
import { existsSync } from 'fs';

// Load environment
const envPath = existsSync(path.resolve(process.cwd(), '.env.local'))
  ? path.resolve(process.cwd(), '.env.local')
  : path.resolve(process.cwd(), '.env');
dotenv.config({ path: envPath });

const supabaseUrl = process.env.VITE_SUPABASE_URL!;
const supabaseServiceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;

const supabase = createClient(supabaseUrl, supabaseServiceRoleKey);

async function checkTestUsers() {
  console.log('=== Checking Test User Data ===\n');

  // List all users in auth
  const { data: authUsers, error: authError } = await supabase.auth.admin.listUsers();
  if (authError) {
    console.error('Error listing auth users:', authError);
    return;
  }

  console.log(`Found ${authUsers.users.length} users in auth.users\n`);

  // Check each test user
  const args = process.argv.slice(2);
  const testEmails = args.length > 0 ? args : [
    'owner@test.schoolhub',
    'admin@test.schoolhub',
    'teacher@test.schoolhub',
    'parent@test.schoolhub',
    'student@test.schoolhub'
  ];

  for (const email of testEmails) {
    const authUser = authUsers.users.find(u => u.email === email);
    
    console.log(`\n--- ${email} ---`);
    
    if (!authUser) {
      console.log('  ❌ NOT FOUND in auth.users');
      continue;
    }
    
    console.log(`  ✓ Auth ID: ${authUser.id}`);
    
    // Check profile
    const { data: profile, error: profileError } = await supabase
      .from('profiles')
      .select('id, tenant_id, school_id, full_name, status, onboarding_complete')
      .eq('id', authUser.id)
      .maybeSingle();
    
    if (profileError) {
      console.log(`  ❌ Profile error: ${profileError.message}`);
    } else if (profile) {
      console.log(`  ✓ Profile: tenant=${profile.tenant_id}, school=${profile.school_id}, status=${profile.status}, onboarding_complete=${profile.onboarding_complete}`);
    } else {
      console.log('  ❌ No profile found');
    }

    // Check user_roles
    const { data: roles, error: rolesError } = await supabase
      .from('user_roles')
      .select('role, tenant_id, school_id')
      .eq('user_id', authUser.id);
    
    if (rolesError) {
      console.log(`  ❌ Roles error: ${rolesError.message}`);
    } else if (roles && roles.length > 0) {
      roles.forEach(r => {
        console.log(`  ✓ Role: ${r.role} (tenant=${r.tenant_id}, school=${r.school_id})`);
      });
    } else {
      console.log('  ❌ No roles found');
    }

    // Check onboarding_state
    const { data: onboarding, error: onboardingError } = await supabase
      .from('onboarding_state')
      .select('persona, current_step, completed_at')
      .eq('user_id', authUser.id);
    
    if (onboardingError) {
      console.log(`  ❌ Onboarding error: ${onboardingError.message}`);
    } else if (onboarding && onboarding.length > 0) {
      onboarding.forEach(o => {
        console.log(`  ✓ Onboarding: persona=${o.persona}, step=${o.current_step}, completed=${o.completed_at ? 'YES' : 'NO'}`);
      });
    } else {
      console.log('  ❌ No onboarding state found');
    }
  }

  console.log('\n=== Check Complete ===');
}

checkTestUsers();
