import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load env from root or backend
dotenv.config({ path: path.resolve(__dirname, '../.env') });

const supabaseUrl = process.env.VITE_SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !supabaseKey) {
  console.error('Missing Supabase credentials in .env');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey);

async function fix() {
  const email = 'admin@test.schoolhub';
  console.log(`Looking for user: ${email}`);

  const { data: { users }, error } = await supabase.auth.admin.listUsers();
  if (error) {
    console.error('List users error:', error);
    return;
  }

  const user = users.find(u => u.email === email);
  if (!user) {
    console.log('User not found in auth.users');
    return;
  }
  console.log(`Found user ${user.id}`);

  // Upsert profile
  const { error: updateError } = await supabase
    .from('profiles')
    .upsert({ 
      id: user.id,
      tenant_id: '11111111-1111-1111-1111-111111111111',
      school_id: '22222222-2222-2222-2222-222222222222',
      email: email,
      full_name: 'Test Admin',
      onboarding_complete: true,
      status: 'active'
    }); // removed .eq()

  if (updateError) {
    console.error('Profile update error message:', updateError.message);
    console.error('Profile update error code:', updateError.code);
  } else {
    console.log('Successfully updated profile onboarding_complete=true');
  }

  // Also ensure onboarding_state is complete
  const { error: stateError } = await supabase
  .from('onboarding_state')
  .upsert({
    user_id: user.id,
    tenant_id: '11111111-1111-1111-1111-111111111111', // Test tenant
    persona: 'school_admin',
    current_step: 12,
    completed_at: new Date().toISOString()
  });

  if (stateError) console.error('Onboarding state error:', stateError);
  else console.log('Updated onboarding_state');
}

fix();
