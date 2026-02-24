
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

const TARGET_EMAIL = 'admin@test.schoolhub';
const TARGET_ID = 'e333ac13-e689-4c4b-a537-065170aa6e38';
const TEST_TENANT_ID = '11111111-1111-1111-1111-111111111111';
const TEST_SCHOOL_ID = '22222222-2222-2222-2222-222222222222';

async function main() {
  console.error('--- STARTING REPAIR ---');
  
  // 1. Verify User Exists
  console.error(`Checking user existence for ID: ${TARGET_ID}`);
  const { data: user, error: userError } = await supabase.auth.admin.getUserById(TARGET_ID);
  
  if (userError) {
    console.error('Error fetching user:', userError);
    return;
  }
  
  if (!user || !user.user) {
    console.error('User not found!');
    return;
  }
  console.error('User found:', user.user.email);

  // 2. Fix Profile
  console.error('Attempting Profile Upsert...');
  const { error: profileError } = await supabase.from('profiles').upsert({
    id: TARGET_ID,
    tenant_id: TEST_TENANT_ID,
    school_id: TEST_SCHOOL_ID,
    full_name: 'Test Admin',
    email: TARGET_EMAIL,
    status: 'active',
    onboarding_complete: true,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString()
  });

  if (profileError) {
    console.error('FATAL: Profile Upsert Error:', profileError);
    return; // Stop if profile fails
  }
  console.error('SUCCESS: Profile Upserted');

  // 3. Fix User Roles
  console.error('Attempting Role Upsert...');
  const { error: roleError } = await supabase.from('user_roles').upsert({
    user_id: TARGET_ID,
    tenant_id: TEST_TENANT_ID,
    school_id: TEST_SCHOOL_ID,
    role: 'school_admin'
  }, { onConflict: 'user_id,tenant_id,school_id,role' });

  if (roleError) console.error('Role Upsert Error:', roleError);
  else console.error('SUCCESS: Role Upserted');

  // 4. Fix Org Users
  console.error('Attempting Org User Upsert...');
  const { error: orgError } = await supabase.from('org_users').upsert({
    user_id: TARGET_ID,
    organization_id: TEST_SCHOOL_ID,
    status: 'active',
    created_at: new Date().toISOString()
  });

  if (orgError) console.error('Org User Error:', orgError);
  else console.error('SUCCESS: Org User Upserted');

  // 5. Fix Onboarding State
  console.error('Attempting Onboarding State Upsert...');
  const { error: onbError } = await supabase.from('onboarding_state').upsert({
    user_id: TARGET_ID,
    tenant_id: TEST_TENANT_ID,
    persona: 'school_admin',
    current_step: 12,
    completed_at: new Date().toISOString()
  });

  if (onbError) console.error('Onboarding State Error:', onbError);
  else console.error('SUCCESS: Onboarding State Upserted');

  console.error('--- REPAIR COMPLETE ---');
  process.exit(0);
}

main().catch(err => {
  console.error('Unhandled script error:', err);
  process.exit(1);
});
