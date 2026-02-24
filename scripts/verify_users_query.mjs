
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

    // 1. Get Tenant ID for Admin
    const { rows: profiles } = await client.query(
      `SELECT tenant_id FROM public.profiles WHERE email = $1`,
      [TEST_USER_EMAIL]
    );
    const tenantId = profiles[0]?.tenant_id;
    console.log('Tenant:', tenantId);

    if (!tenantId) throw new Error('Tenant not found');

    // 2. Simulate Service Query: Get Profiles + Roles
    // UsersService: profiles.findMany({ where: { tenant_id }, include: { user_roles } })
    
    // Manual Left Join simulation
    const { rows: users } = await client.query(`
      SELECT 
        p.id, 
        p.full_name, 
        p.email, 
        p.tenant_id,
        json_agg(ur.role) as roles
      FROM public.profiles p
      LEFT JOIN public.user_roles ur ON p.id = ur.user_id
      WHERE p.tenant_id = $1
      GROUP BY p.id
    `, [tenantId]);

    console.log(`Found ${users.length} users in tenant.`);
    console.log(JSON.stringify(users, null, 2));

  } catch (err) {
    console.error('Error:', err);
  } finally {
    await client.end();
  }
}

run();
