
import { createClient } from '@supabase/supabase-js';

// The target comes only from the environment. This calls an RPC that creates a
// tenant, so it has no default project and can never act on production by
// omission (INV-SEC-045).
const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!SUPABASE_URL || !SUPABASE_KEY) {
  console.error('SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are both required (no default target).');
  process.exit(1);
}

const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

async function verify() {
    console.log('Verifying RPC initialize_tenant_for_signup...');
    const userId = crypto.randomUUID();
    const email = `verify_${Date.now()}@test.com`;
    
    const { data, error } = await supabase.rpc('initialize_tenant_for_signup', {
        p_user_id: userId,
        p_school_name: 'Verification School Check',
        p_country_code: 'KE',
        p_currency: 'KES',
        p_school_type: 'secondary',
        p_full_name: 'Verification Bot',
        p_email: email
    });

    if (error) {
        console.error('❌ RPC Failed:', error);
        process.exit(1);
    } else {
        console.log('✅ RPC Success! Data:', JSON.stringify(data));
    }
}

verify();
