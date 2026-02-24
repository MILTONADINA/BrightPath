
import pg from 'pg';
const { Client } = pg;

// Use the NEW pooler URL
const DATABASE_URL = 'postgresql://postgres.goyccjlekcczyyjipcqx:myltonnE%409906.%2C@aws-0-us-west-2.pooler.supabase.com:6543/postgres?pgbouncer=true';

const client = new Client({
  connectionString: DATABASE_URL,
  ssl: { rejectUnauthorized: false }
});

async function run() {
    try {
        await client.connect();
        const email = 'admin_new@brightpath.com';
        console.log(`Checking profile for ${email}...`);

        const resUser = await client.query('SELECT id FROM auth.users WHERE email = $1', [email]);
        if (resUser.rows.length === 0) throw new Error('User not found');
        const userId = resUser.rows[0].id;

        const resProfile = await client.query('SELECT * FROM public.profiles WHERE id = $1::uuid', [userId]);
        console.log('Profile:', resProfile.rows[0]);

    } catch (e) {
        console.error('Error:', e);
    } finally {
        await client.end();
    }
}

run();
