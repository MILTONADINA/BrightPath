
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

    // 1. Get User and Tenant
    const { rows: profiles } = await client.query(
      `SELECT id, tenant_id FROM public.profiles WHERE email = $1`, 
      [TEST_USER_EMAIL]
    );
    if (!profiles.length) throw new Error('User not found');
    const user = profiles[0];
    console.log(`User: ${user.id}, Tenant: ${user.tenant_id}`);

    // 2. Check/Create School
    // Check if school exists for tenant
    const { rows: schools } = await client.query(
      `SELECT * FROM public.schools WHERE tenant_id = $1`,
      [user.tenant_id]
    );

    let schoolId;
    if (schools.length > 0) {
      console.log('School exists:', schools[0].id);
      schoolId = schools[0].id;
    } else {
      console.log('Creating new school...');
      const { rows: newSchool } = await client.query(`
        INSERT INTO public.schools (tenant_id, name, type, country)
        VALUES ($1, 'BrightPath Academy', 'Secondary', 'KE')
        RETURNING id
      `, [user.tenant_id]);
      schoolId = newSchool[0].id;
      console.log('Created school:', schoolId);
    }

    // 3. Update Profile
    console.log('Updating profile with school_id...');
    await client.query(`
      UPDATE public.profiles SET school_id = $1 WHERE id = $2
    `, [schoolId, user.id]);

    // 4. Update User Role (using try/catch/update logic since composite key)
    // Actually user_roles doesn't have unique constraint on ID usually, but has (user_id, tenant_id, role).
    // We update the existing role row.
    console.log('Updating user_roles with school_id...');
    await client.query(`
      UPDATE public.user_roles 
      SET school_id = $1 
      WHERE user_id = $2 AND tenant_id = $3 AND role = 'school_admin'
    `, [schoolId, user.id, user.tenant_id]);

    // 5. Verify
    const { rows: verify } = await client.query(
      `SELECT p.school_id as profile_school, ur.school_id as role_school 
       FROM public.profiles p 
       JOIN public.user_roles ur ON p.id = ur.user_id 
       WHERE p.id = $1`,
      [user.id]
    );
    console.log('Verification:', verify[0]);

  } catch (err) {
    console.error(err);
  } finally {
    await client.end();
  }
}

run();
