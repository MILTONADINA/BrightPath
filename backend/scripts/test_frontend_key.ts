import { createClient } from '@supabase/supabase-js';

// Diagnostic: signs in with a publishable key and reads the signed-in user's profile
// and roles, to debug key/RLS problems. The target and the test account come only
// from the environment: there is no default project and no committed credential, so
// it cannot reach production by omission (INV-SEC-045).
//   SUPABASE_URL=... SUPABASE_PUBLISHABLE_KEY=... E2E_USER_EMAIL=... E2E_USER_PASSWORD=... \
//     npx ts-node backend/scripts/test_frontend_key.ts
const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_KEY = process.env.SUPABASE_PUBLISHABLE_KEY;
const EMAIL = process.env.E2E_USER_EMAIL;
const PASSWORD = process.env.E2E_USER_PASSWORD;

if (!SUPABASE_URL || !SUPABASE_KEY || !EMAIL || !PASSWORD) {
  console.error(
    'SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, E2E_USER_EMAIL and E2E_USER_PASSWORD are all required (no default target).',
  );
  process.exit(1);
}

const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

async function main() {
  console.log('Testing Supabase Connection with Frontend Key...');
  console.log('URL:', SUPABASE_URL);

  try {
    // 1. Test Auth Login
    console.log('\n--- Attempting Login ---');
    const { data: authData, error: authError } =
      await supabase.auth.signInWithPassword({
        email: EMAIL!,
        password: PASSWORD!,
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
