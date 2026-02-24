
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

    console.log(`User ID: ${userId}`);

    // Update Profile
    console.log('Updating profile onboarding_complete...');
    await client.query(`
        UPDATE public.profiles 
        SET onboarding_complete = true 
        WHERE id = $1
    `, [userId]);
    
    console.log('✅ Profile updated.');

  } catch (err) {
    console.error(err);
  } finally {
    await client.end();
  }
}

run();
