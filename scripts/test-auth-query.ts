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
const supabaseAnonKey = process.env.VITE_SUPABASE_ANON_KEY!;

async function testAuthenticatedQuery() {
  console.log('=== Testing Authenticated Query for User Roles ===\n');

  // Create an anon client (same as browser would use)
  const client = createClient(supabaseUrl, supabaseAnonKey);
  
  // Sign in using password
  console.log('Signing in as teacher@test.schoolhub...');
  const { data: authData, error: authError } = await client.auth.signInWithPassword({
    email: 'teacher@test.schoolhub',
    password: 'Test@2025!'
  });
  
  if (authError) {
    console.error('Authentication error:', authError.message);
    process.exit(1);
  }
  
  console.log('✓ Authenticated as teacher@test.schoolhub');
  console.log('  User ID:', authData.user?.id);
  
  // Now try to query user_roles as the authenticated user
  console.log('\n--- Testing user_roles query ---');
  const { data: roles, error: rolesError } = await client
    .from('user_roles')
    .select('role, tenant_id, school_id')
    .eq('user_id', authData.user!.id);
  
  if (rolesError) {
    console.log('❌ Error querying user_roles:', rolesError.message);
    console.log('   Code:', rolesError.code);
    console.log('   Details:', rolesError.details);
    console.log('   Hint:', rolesError.hint);
  } else if (roles && roles.length > 0) {
    console.log('✓ Roles found:');
    roles.forEach(r => console.log(`   - ${r.role}`));
  } else {
    console.log('❌ No roles returned (empty array)');
  }
  
  // Also test profiles query
  console.log('\n--- Testing profiles query ---');
  const { data: profile, error: profileError } = await client
    .from('profiles')
    .select('id, tenant_id, school_id, full_name, status')
    .eq('id', authData.user!.id)
    .maybeSingle();
  
  if (profileError) {
    console.log('❌ Error querying profiles:', profileError.message);
    console.log('   Code:', profileError.code);
  } else if (profile) {
    console.log('✓ Profile found:');
    console.log(`   - tenant_id: ${profile.tenant_id}`);
    console.log(`   - school_id: ${profile.school_id}`);
    console.log(`   - status: ${profile.status}`);
  } else {
    console.log('❌ No profile returned');
  }
  
  console.log('\n=== Test Complete ===');
  process.exit(0);
}

testAuthenticatedQuery().catch(err => {
  console.error('Unexpected error:', err);
  process.exit(1);
});
