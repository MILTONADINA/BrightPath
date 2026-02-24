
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
    console.log('Connecting...');
    await client.connect();

    // Get User & Tenant
    const { rows: profiles } = await client.query(
      `SELECT id, tenant_id FROM public.profiles WHERE email = $1`, 
      [TEST_USER_EMAIL]
    );
    const user = profiles[0];
    if (!user) throw new Error('User not found');

    console.log(`User: ${user.id}, Tenant: ${user.tenant_id}`);

    // Insert Role
    console.log('Insert school_admin role...');
    try {
      await client.query(`
        INSERT INTO public.user_roles (user_id, tenant_id, role)
        VALUES ($1, $2, 'school_admin')
      `, [user.id, user.tenant_id]);
      console.log('Role inserted successfully');
    } catch (e) {
      console.log('Insert skipped (might already exist):', e.message);
    }
    
    // Verify
    const { rows: roles } = await client.query(
      `SELECT * FROM public.user_roles WHERE user_id = $1`, 
      [user.id]
    );
    console.log('Roles:', JSON.stringify(roles, null, 2));

  } catch (err) {
    console.error(err);
  } finally {
    await client.end();
  }
}

run();
