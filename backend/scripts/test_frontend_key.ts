import { createClient } from '@supabase/supabase-js';

// Configuration from /Users/milto/Projects/BrightPath/.env
const SUPABASE_URL = 'https://goyccjlekcczyyjipcqx.supabase.co';
const SUPABASE_KEY = 'sb_publishable_VEBWzGVt4QLRCbakgtommw_nKOsx9F0'; // The suspicious key

const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

async function main() {
  console.log('Testing Supabase Connection with Frontend Key...');
  console.log('URL:', SUPABASE_URL);
  console.log('Key:', SUPABASE_KEY);

  try {
    // 1. Test Auth Login
    console.log('\n--- Attempting Login ---');
    const { data: authData, error: authError } =
      await supabase.auth.signInWithPassword({
        email: 'admin@test.schoolhub',
        password: 'Test@2025!',
      });

    if (authError) {
      console.error('Login Failed:', authError.message);
      console.error('Full Error:', authError);
      return;
    }

    console.log('Login Successful!');
    console.log('User ID:', authData.user?.id);

    // 2. Test Fetch Profile (mimicking AuthContext)
    console.log('\n--- Attempting to Fetch Profile ---');
    if (!authData.user) {
      console.error('No user in authData, skipping profile fetch');
      return;
    }

    const { data: profile, error: profileError } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', authData.user.id)
      .single();

    if (profileError) {
      console.error('Profile Fetch Failed:', profileError.message);
      console.error('Full Error:', profileError);
      // Check for hints about RLS or Key issues
      if (profileError.code === 'PGRST301') {
        console.error(
          'Hint: JWT or API Key issues often cause 401/403 or PGRST* errors.',
        );
      }
    } else {
      console.log('Profile Fetch Successful!');
      console.log('Profile:', profile);
    }

    // 3. Test Fetch Roles
    console.log('\n--- Attempting to Fetch Roles ---');
    const { data: roles, error: rolesError } = await supabase
      .from('user_roles')
      .select('*')
      .eq('user_id', authData.user.id);

    if (rolesError) {
      console.error('Roles Fetch Failed:', rolesError.message);
      console.error('Full Error:', rolesError);
    } else {
      console.log('Roles Fetch Successful!');
      console.log('Roles Count:', roles.length);
      console.log('Roles:', roles);
    }

    // 3. Test RLS / public.users indirect check
    // If we can't query profiles, we can't really debug RLS from client easily,
    // but the error message is key.
  } catch (err) {
    console.error('Unexpected Script Error:', err);
  }
}

main();
