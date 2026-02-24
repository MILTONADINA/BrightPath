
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
    
    // Get User ID
    const { rows: users } = await client.query(`SELECT id FROM auth.users WHERE email = $1`, [TEST_USER_EMAIL]);
    const userId = users[0]?.id;
    console.log('User ID:', userId);

    if (userId) {
        // Check Roles
        const { rows: roles } = await client.query(`SELECT * FROM public.user_roles WHERE user_id = $1`, [userId]);
        console.log('Roles:', JSON.stringify(roles, null, 2));

        // Check Profile
        const { rows: profile } = await client.query(`SELECT * FROM public.profiles WHERE id = $1`, [userId]);
        console.log('Profile:', JSON.stringify(profile, null, 2));
    }

  } catch (err) {
    console.error(err);
  } finally {
    await client.end();
  }
}

run();
