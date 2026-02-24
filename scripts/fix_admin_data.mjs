
import pg from 'pg';
const { Client } = pg;

const DATABASE_URL = 'postgresql://postgres.goyccjlekcczyyjipcqx:myltonnE%409906.%2C@aws-0-us-west-2.pooler.supabase.com:5432/postgres';
const TEST_USER_EMAIL = 'admin_new@brightpath.com';

const client = new Client({
  connectionString: DATABASE_URL,
  ssl: { rejectUnauthorized: false }
});

async function run() {
  try {
    await client.connect();

    // Get User
    const { rows: users } = await client.query(`SELECT id FROM auth.users WHERE email = $1`, [TEST_USER_EMAIL]);
    const userId = users[0]?.id;
    if (!userId) throw new Error("User not found");

    // Get correct tenant from profile
    const { rows: profiles } = await client.query(`SELECT tenant_id FROM public.profiles WHERE id = $1`, [userId]);
    const correctTenantId = profiles[0]?.tenant_id;
    console.log(`Correct Tenant: ${correctTenantId}`);

    if (correctTenantId) {
        // 1. Delete mismatching roles
        console.log('Cleaning bad roles...');
        await client.query(`
            DELETE FROM public.user_roles 
            WHERE user_id = $1 AND tenant_id != $2
        `, [userId, correctTenantId]);

        // 2. Ensure they have 'school_admin' role
         await client.query(`
            INSERT INTO public.user_roles (user_id, tenant_id, role)
            VALUES ($1, $2, 'school_admin')
            ON CONFLICT (user_id, tenant_id, role) DO NOTHING
        `, [userId, correctTenantId]);

        // 3. Mark profile as onboarding_complete
        console.log('Updating profile onboarding_complete...');
        await client.query(`
            UPDATE public.profiles 
            SET onboarding_complete = true 
            WHERE id = $1
        `, [userId]);
        
        console.log('✅ Data cleaned and updated.');
    }

  } catch (err) {
    console.error(err);
  } finally {
    await client.end();
  }
}

run();
