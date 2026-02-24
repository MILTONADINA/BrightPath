import { createClient } from '@supabase/supabase-js';
import { PrismaClient } from '@prisma/client';
import * as dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const dotenvPath = path.join(__dirname, '../../.env');
console.log(`Loading .env from: ${dotenvPath}`);
const result = dotenv.config({ path: dotenvPath, override: true });
if (result.error) {
  console.error('Error loading .env:', result.error);
}

const SUPABASE_URL = process.env.VITE_SUPABASE_URL;
const SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

console.log('SUPABASE_URL:', SUPABASE_URL);
console.log('SERVICE_ROLE_KEY (len):', SERVICE_ROLE_KEY?.length);
console.log('SERVICE_ROLE_KEY (start):', SERVICE_ROLE_KEY?.substring(0, 10));

if (!SUPABASE_URL || !SERVICE_ROLE_KEY) {
  console.error('Missing VITE_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY');
  process.exit(1);
}

const supabase = createClient(SUPABASE_URL, SERVICE_ROLE_KEY, {
  auth: {
    autoRefreshToken: false,
    persistSession: false,
  },
});

// Configure Prisma with connection pool connection string
const prisma = new PrismaClient({
  datasources: {
    db: {
      url: process.env.DATABASE_URL,
    },
  },
});

const TEST_USERS = [
  {
    email: 'teacher@test.schoolhub',
    password: 'Test@2025!',
    role: 'teacher',
    name: 'Test Teacher',
  },
  {
    email: 'parent@test.schoolhub',
    password: 'Test@2025!',
    role: 'parent',
    name: 'Test Parent',
  },
  {
    email: 'student@test.schoolhub',
    password: 'Test@2025!',
    role: 'student',
    name: 'Test Student',
  },
];

async function main() {
  console.log('Starting Role Verification...');

  // 1. Get Admin Tenant/Org via verified email
  const admin = await prisma.profiles.findFirst({
    where: { email: 'admin@test.schoolhub' },
    select: { tenant_id: true, school_id: true },
  });

  if (!admin?.tenant_id || !admin?.school_id) {
    console.error(
      'Admin profile (admin@test.schoolhub) not found or missing tenant/school_id.',
    );
    process.exit(1);
  }

  const { tenant_id, school_id } = admin;
  console.log(`Using Tenant: ${tenant_id}, School ID: ${school_id}`);

  for (const user of TEST_USERS) {
    console.log(`Processing ${user.role} (${user.email})...`);

    // 2. Create/Get User in Supabase Auth
    let userId = '';
    const {
      data: { users },
      error: listError,
    } = await supabase.auth.admin.listUsers();

    const existingUser = users?.find((u) => u.email === user.email);

    if (existingUser) {
      console.log(`  - User exists in Auth: ${existingUser.id}`);
      userId = existingUser.id;
    } else {
      console.log(`  - Creating user in Auth...`);
      const { data: newUser, error: createError } =
        await supabase.auth.admin.createUser({
          email: user.email,
          password: user.password,
          email_confirm: true,
        });

      if (createError) {
        console.error(`  - Failed to create user: ${createError.message}`);
        continue;
      }
      userId = newUser.user.id;
      console.log(`  - Created: ${userId}`);
    }

    // 3. Ensure Role Definition exists in 'roles' table (Metadata)
    await prisma.roles.upsert({
      where: { tenant_id_name: { tenant_id, name: user.role } },
      update: {},
      create: {
        tenant_id,
        name: user.role,
        display_name: user.role.charAt(0).toUpperCase() + user.role.slice(1),
        description: `System created ${user.role} role`,
        type: 'user', // Required field
        is_default: false,
      },
    });
    console.log(`  - Role '${user.role}' metadata ensured.`);

    // 4. Ensure Profile exists
    const profileData = {
      id: userId,
      email: user.email,
      full_name: user.name,
      tenant_id,
      school_id,
      status: 'active',
      onboarding_complete: true,
    };
    console.log('Upserting Profile with data:', JSON.stringify(profileData));

    await prisma.profiles.upsert({
      where: { id: userId },
      update: {
        tenant_id,
        school_id,
        status: 'active',
      },
      create: profileData as any,
    });
    console.log(`  - Profile ensured.`);

    // 5. Ensure User Role Link in 'user_roles' table
    // Unique constraint: [user_id, tenant_id, school_id, role]
    await prisma.user_roles.upsert({
      where: {
        user_id_tenant_id_school_id_role: {
          user_id: userId,
          tenant_id,
          school_id, // organization_id maps to school_id column
          role: user.role, // String name, not ID
        },
      },
      update: {},
      create: {
        user_id: userId,
        tenant_id,
        school_id,
        role: user.role,
      },
    });
    console.log(`  - User Role linked.`);

    // 6. Verify Login (Client Side Simulation)
    console.log(`  - Verifying Login...`);
    const { data: signInData, error: signInError } =
      await supabase.auth.signInWithPassword({
        email: user.email,
        password: user.password,
      });

    if (signInError) {
      console.error(`  - Login FAILED: ${signInError.message}`);
    } else {
      console.log(`  - Login SUCCESS. Session Created.`);
    }
  }

  console.log('\nRole Verification Script Complete.');
}

main()
  .catch((e) => {
    console.error('VERIFICATION ERROR:', e instanceof Error ? e.message : e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
