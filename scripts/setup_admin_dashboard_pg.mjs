
import pg from 'pg';
const { Client } = pg;

// Remote DB URL
const DATABASE_URL = 'postgresql://postgres.goyccjlekcczyyjipcqx:myltonnE%409906.%2C@aws-0-us-west-2.pooler.supabase.com:5432/postgres';
const TEST_USER_EMAIL = 'admin_new@brightpath.com';

const client = new Client({
  connectionString: DATABASE_URL,
  ssl: { rejectUnauthorized: false }
});

async function run() {
  try {
    console.log('Connecting to DB...');
    await client.connect();

    // 1. Get User ID
    const { rows: users } = await client.query(
      `SELECT id, email FROM auth.users WHERE email = $1`, 
      [TEST_USER_EMAIL]
    );

    if (users.length === 0) {
      console.error('User not found. Please create via UI.');
      process.exit(1);
    }
    const user = users[0];
    console.log(`Found User: ${user.id}`);

    // 2. Run RPC for Tenant Setup if needed & Get Tenant ID
    let tenantId;
    
    // Check if profile exists and has tenant
    const { rows: profiles } = await client.query(
      `SELECT tenant_id FROM public.profiles WHERE id = $1`,
      [user.id]
    );

    if (!profiles[0]?.tenant_id) {
       console.log('Running initialize_tenant_for_signup RPC...');
       // Direct SQL call
       const { rows: rpcResult } = await client.query(`
         SELECT * FROM public.initialize_tenant_for_signup(
           $1, -- p_user_id
           'BrightPath Automation Academy', -- p_school_name
           'KE', -- p_country_code
           'KES', -- p_currency
           'secondary', -- p_school_type
           'Admin Automation', -- p_full_name
           $2 -- p_email
         )
       `, [user.id, TEST_USER_EMAIL]);
       
       console.log('RPC Result:', rpcResult);
       tenantId = rpcResult[0]?.tenant_id;
       console.log('✅ RPC executed. Tenant ID:', tenantId);
    } else {
       tenantId = profiles[0].tenant_id;
       console.log('✅ Tenant already linked:', tenantId);
    }

    if (!tenantId) {
        // Fallback: fetch again from profile just in case
        const { rows: p2 } = await client.query(`SELECT tenant_id FROM public.profiles WHERE id = $1`, [user.id]);
        tenantId = p2[0]?.tenant_id;
    }
    
    if (!tenantId) {
        throw new Error("Could not determine Tenant ID");
    }

    // 3. Insert Onboarding State
    console.log('Updating onboarding_state...');
    
    // Using correct schema: current_step (int), last_updated_at, completed_at
    await client.query(`
      INSERT INTO public.onboarding_state (
        user_id, 
        tenant_id,
        persona, 
        current_step, 
        completed_at, 
        last_updated_at
      )
      VALUES ($1, $2, 'school_admin', 99, NOW(), NOW())
      ON CONFLICT (user_id, persona) 
      DO UPDATE SET 
        completed_at = EXCLUDED.completed_at,
        current_step = 99,
        tenant_id = EXCLUDED.tenant_id,
        last_updated_at = NOW()
    `, [user.id, tenantId]);
    
    console.log('✅ Onboarding State updated to COMPLETE.');

  } catch (err) {
    console.error('DB Error:', err);
  } finally {
    await client.end();
  }
}

run();
