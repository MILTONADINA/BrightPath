
import { createClient } from '@supabase/supabase-js';

// Use service role key to bypass RLS and auth restrictions
const SUPABASE_URL = process.env.VITE_SUPABASE_URL || 'https://goyccjlekcczyyjipcqx.supabase.co';
const SUPABASE_SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImdveWNjamxla2Njenl5amlwY3F4Iiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc2NDI4MDg2OSwiZXhwIjoyMDc5ODU2ODY5fQ.5r9huwx4_cAYUD_QowH5OdbsBOuVWyKC_gEQ3e2RBK4';

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_KEY);

const TEST_USER_EMAIL = 'admin_new@brightpath.com';

async function setupDashboard() {
  console.log(`🚀 Setting up Dashboard access for ${TEST_USER_EMAIL}...`);

  // 1. Get User ID
  const { data: { users }, error: userError } = await supabase.auth.admin.listUsers();
  if (userError) throw userError;

  let user = users.find(u => u.email === TEST_USER_EMAIL);
  
  if (!user) {
    console.log('User not found. Cannot proceed (Create user via UI first or update script).');
    // For now assuming user exists from previous implementation
    process.exit(1);
  }

  console.log(`✅ Found User ID: ${user.id}`);

  // 2. Check if Tenant exists (Step 1 result)
  // We check if they have a profile with a tenant_id
  const { data: profile } = await supabase
    .from('profiles')
    .select('tenant_id')
    .eq('id', user.id)
    .single();

  if (!profile?.tenant_id) {
    console.log('⚠️ No Tenant linked. Running initialize_tenant_for_signup RPC...');
    
    const { data: rpcData, error: rpcError } = await supabase.rpc('initialize_tenant_for_signup', {
        p_user_id: user.id,
        p_school_name: 'BrightPath Automation Academy',
        p_country_code: 'KE',
        p_currency: 'KES',
        p_school_type: 'secondary',
        p_full_name: 'Admin Automation',
        p_email: TEST_USER_EMAIL
    });

    if (rpcError) {
        // Ignore unique violation if it's just a retry race condition
        console.error('RPC Error:', rpcError);
    } else {
        console.log('✅ Tenant Initialized via RPC.');
    }
  } else {
    console.log('✅ Tenant already exists.');
  }

  // 3. Mark Onboarding as Complete (Steps 2-12)
  const { data: onboardingState } = await supabase
    .from('onboarding_state')
    .select('*')
    .eq('user_id', user.id)
    .eq('persona', 'school_admin')
    .maybeSingle();

  if (!onboardingState || !onboardingState.completed_at) {
    console.log('⚠️ Onboarding incomplete. Marking as complete...');
    
    // Upsert to ensure it exists and is completed
    const { error: upsertError } = await supabase
      .from('onboarding_state')
      .upsert({
        user_id: user.id,
        persona: 'school_admin',
        current_step_id: 'success',
        steps_history: ['org_basics', 'identity', 'success'],
        completed_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      }, { onConflict: 'user_id, persona' });

    if (upsertError) throw upsertError;
    console.log('✅ Onboarding State updated to COMPLETE.');
  } else {
    console.log('✅ Onboarding already marked complete.');
  }

  console.log('🎉 Setup Complete! User should be able to access Dashboard.');
}

setupDashboard().catch(console.error);
