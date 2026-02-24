
import pg from 'pg';
const { Client } = pg;

// Use the NEW pooler URL
const DATABASE_URL = 'postgresql://postgres.goyccjlekcczyyjipcqx:myltonnE%409906.%2C@aws-0-us-west-2.pooler.supabase.com:6543/postgres?pgbouncer=true';

const client = new Client({
  connectionString: DATABASE_URL,
  ssl: { rejectUnauthorized: false }
});

// Mock APP_ROLES and normalizeRole from app-roles.ts
const APP_ROLES = {
    ADMIN: 'admin',
    SCHOOL_ADMIN: 'school_admin'
};

const ROLE_ALIASES = {
  school_admin: 'admin',
  school_owner: 'owner',
  // ... others
};

function normalizeRole(role) {
  if (!role) return null;
  const lower = role.toLowerCase().trim();
  // Check exact match (simplified)
  if (['admin', 'teacher', 'school_admin'].includes(lower)) {
     // If it is 'school_admin', check alias
     if (ROLE_ALIASES[lower]) return ROLE_ALIASES[lower];
     return lower; // 'admin' returns 'admin'
  }
  // Check aliases
  if (ROLE_ALIASES[lower]) return ROLE_ALIASES[lower];
  
  return lower; // Default fallback
}

async function run() {
    try {
        await client.connect();
        const email = 'admin_new@brightpath.com';
        console.log(`Checking logic for ${email} with URL: ${DATABASE_URL}`);

        const resUser = await client.query('SELECT id FROM auth.users WHERE email = $1', [email]);
        if (resUser.rows.length === 0) throw new Error('User not found');
        const userId = resUser.rows[0].id;
        console.log(`User ID: ${userId}`);

        // Fetch roles
        const resRoles = await client.query('SELECT * FROM public.user_roles WHERE user_id = $1::uuid', [userId]);
        const userRoles = resRoles.rows;
        console.log('DB Roles:', userRoles);

        if (userRoles.length === 0) {
            console.log('FAIL: No roles found');
            return;
        }

        // Normalize
        const normalized = userRoles.map(r => normalizeRole(r.role)).filter(r => r);
        console.log('Normalized Roles:', normalized);

        // Check required
        const required = ['admin', 'teacher'];
        const hasRole = required.some(req => normalized.includes(req));

        if (hasRole) {
            console.log('SUCCESS: Access should be GRANTED');
        } else {
            console.log('FAIL: Access would be DENIED');
            console.log(`Required: ${required.join(', ')}`);
            console.log(`Have: ${normalized.join(', ')}`);
        }

    } catch (e) {
        console.error('Error:', e);
    } finally {
        await client.end();
    }
}

run();
