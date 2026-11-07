
// INV-SEC-053: the guard runs before the client library is imported or any client exists.
// This script writes tenants, so it targets the local stack unless the owner opts in.
import { assertLocalSupabaseTarget, LOCAL_SUPABASE_API_URL } from './supabase-target-guard.mjs';

const SUPABASE_URL = assertLocalSupabaseTarget(process.env.VITE_SUPABASE_URL || LOCAL_SUPABASE_API_URL, process.env);
const SUPABASE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!SUPABASE_KEY) {
    console.error('REFUSED: SUPABASE_SERVICE_ROLE_KEY is not set in the environment.');
    process.exit(1);
}

const { createClient } = await import('@supabase/supabase-js');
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
