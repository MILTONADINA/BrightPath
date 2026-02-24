import { createClient } from '@supabase/supabase-js';

// Configuration
const SUPABASE_URL = 'https://goyccjlekcczyyjipcqx.supabase.co';
const SERVICE_ROLE_KEY =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImdveWNjamxla2Njenl5amlwY3F4Iiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc2NDI4MDg2OSwiZXhwIjoyMDc5ODU2ODY5fQ.5r9huwx4_cAYUD_QowH5OdbsBOuVWyKC_gEQ3e2RBK4';

if (!SERVICE_ROLE_KEY) {
  console.error('Error: SUPABASE_SERVICE_ROLE_KEY missing');
  process.exit(1);
}

const supabase = createClient(SUPABASE_URL, SERVICE_ROLE_KEY);

async function run() {
  const email = 'admin_new@brightpath.com';
  console.log(`Searching for user: ${email}`);

  // 1. Find User by Email (Admin API)
  const {
    data: { users },
    error: findError,
  } = await supabase.auth.admin.listUsers();

  if (findError) {
    console.error('Error listing users:', findError);
    return;
  }

  const user = users.find((u) => u.email === email);

  if (!user) {
    console.error('User not found!');
    return;
  }

  console.log(`Found User ID: ${user.id}`);

  // 2. Update User Metadata
  console.log('Updating user_metadata...');

  const { data: updateData, error: updateError } =
    await supabase.auth.admin.updateUserById(user.id, {
      user_metadata: {
        ...user.user_metadata,
        role: 'school_admin',
        full_name: 'Admin New',
        onboarding_complete: true,
      },
    });

  if (updateError) {
    console.error('Update Failed:', updateError);
  } else {
    console.log('User Metadata Update Successful!');

    // 3. Update Profiles Table (Crucial for AuthContext priority)
    console.log('Updating profiles table...');
    const { error: profileError } = await supabase
      .from('profiles')
      .update({
        onboarding_complete: true,
        status: 'active',
      })
      .eq('id', user.id);

    if (profileError) {
      console.error('Profile Update Failed:', profileError);
    } else {
      console.log('Profile Table Update Successful!');
    }
  }
}

run();
