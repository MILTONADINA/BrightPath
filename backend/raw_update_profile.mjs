import pg from 'pg';
const { Client } = pg;

const DATABASE_URL =
  process.env.DATABASE_URL ||
  'postgresql://postgres.goyccjlekcczyyjipcqx:myltonnE%409906.%2C@aws-0-us-west-2.pooler.supabase.com:5432/postgres';

const client = new Client({
  connectionString: DATABASE_URL,
  ssl: { rejectUnauthorized: false },
});

async function run() {
  try {
    await client.connect();
    const email = 'admin_new@brightpath.com';
    console.log(`Connected. Updating profile for ${email}...`);

    // 1. Get User ID from auth.users (Supabase Auth schema)
    const resUser = await client.query(
      'SELECT id FROM auth.users WHERE email = $1',
      [email],
    );
    if (resUser.rows.length === 0) {
      console.log('User not found in auth.users');
      return;
    }
    const userId = resUser.rows[0].id;
    console.log(`User ID: ${userId}`);

    // 2. Update Profile in public.profiles
    const resUpdate = await client.query(
      `
            UPDATE public.profiles 
            SET onboarding_complete = true, status = 'active' 
            WHERE id = $1::uuid
        `,
      [userId],
    );

    console.log(`Updated ${resUpdate.rowCount} rows in profiles.`);
  } catch (e) {
    console.error('Error:', e);
  } finally {
    await client.end();
  }
}

run();
