
import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL = 'https://goyccjlekcczyyjipcqx.supabase.co';
const SUPABASE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImdveWNjamxla2Njenl5amlwY3F4Iiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc2NDI4MDg2OSwiZXhwIjoyMDc5ODU2ODY5fQ.5r9huwx4_cAYUD_QowH5OdbsBOuVWyKC_gEQ3e2RBK4';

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
