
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

    // 1. Get User/Tenant
    const { rows: profiles } = await client.query(
      `SELECT id, tenant_id FROM public.profiles WHERE email = $1`, 
      [TEST_USER_EMAIL]
    );
    if (!profiles.length) throw new Error('User not found');
    const user = profiles[0];
    console.log(`User: ${user.id}, Tenant: ${user.tenant_id}`);

    // 2. Organization
    let orgId;
    const { rows: orgs } = await client.query(`SELECT * FROM public.organizations WHERE tenant_id = $1`, [user.tenant_id]);
    if (orgs.length > 0) {
      orgId = orgs[0].id;
      console.log('Organization exists:', orgId);
    } else {
      console.log('Creating Organization...');
      const { rows: newOrg } = await client.query(`
        INSERT INTO public.organizations (tenant_id, name, type)
        VALUES ($1, 'BrightPath Academy', 'school')
        RETURNING id
      `, [user.tenant_id]);
      orgId = newOrg[0].id;
      console.log('Created Organization:', orgId);
    }

    // 3. School (Link to Org)
    const { rows: schools } = await client.query(`SELECT * FROM public.schools WHERE tenant_id = $1`, [user.tenant_id]);
    if (schools.length > 0) {
      const schoolId = schools[0].id;
      console.log('Linking School to Org:', schoolId);
      await client.query(`UPDATE public.schools SET organization_id = $1 WHERE id = $2`, [orgId, schoolId]);
    } else {
      console.log('Creating School linked to Org...');
      await client.query(`
        INSERT INTO public.schools (tenant_id, organization_id, name, type)
        VALUES ($1, $2, 'BrightPath Academy', 'Secondary')
      `, [user.tenant_id, orgId]);
    }

    // 4. Update Profiles (school_id -> orgId)
    console.log('Updating Profiles...');
    await client.query(`UPDATE public.profiles SET school_id = $1 WHERE id = $2`, [orgId, user.id]);

    // 5. Update User Roles (school_id -> orgId)
    console.log('Updating User Roles...');
    // Only update the school_admin role
    await client.query(`
      UPDATE public.user_roles 
      SET school_id = $1 
      WHERE user_id = $2 AND tenant_id = $3 AND role = 'school_admin'
    `, [orgId, user.id, user.tenant_id]);

    console.log('Done!');
  } catch (err) {
    console.error(err);
  } finally {
    await client.end();
  }
}

run();
