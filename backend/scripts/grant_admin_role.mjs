import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient({
  datasources: {
    db: {
      url:
        process.env.DATABASE_URL ||
        'postgresql://postgres.goyccjlekcczyyjipcqx:myltonnE%409906.%2C@aws-0-us-west-2.pooler.supabase.com:5432/postgres',
    },
  },
});

async function main() {
  const email = 'admin@test.schoolhub';
  console.log(`Granting Admin Role to ${email}...`);

  try {
    const user = await prisma.profiles.findFirst({
      where: { email },
    });

    if (!user) {
      console.error('User NOT FOUND');
      return;
    }

    console.log('User Found:', user.id);
    const { id, tenant_id, school_id } = user;

    if (!tenant_id) {
      console.error('Tenant ID missing');
      return;
    }

    // Role to assign: 'admin' (Canonical Name)
    // APP_ROLES.ADMIN = 'admin'
    const ROLE_NAME = 'admin';

    // 1. Ensure Role definition exists in 'roles' table?
    // Usually handled by seeds, but let's be safe if we can access it.
    // 'roles' table usually has (tenant_id, name) PK/Unique.
    // Wait, roles table schema? I didn't verify if 'roles' table exists or used by RolesGuard.
    // RolesGuard queries `user_roles`. `user_roles` has NO ForeignKey to `roles` table visible in schema snippets I saw (I saw `user_roles` relation in `auth_users` but not `roles`).
    // Actually, `RolesGuard` only queries `user_roles` table.
    // `app-roles.ts` defines valid strings.

    // 2. Insert into user_roles
    console.log(`Upserting role '${ROLE_NAME}' into user_roles...`);

    // We need to know the unique constraint on user_roles.
    // Usually (user_id, tenant_id, role) or similar.
    // verify_roles.ts used:
    /*
      where: {
        user_id_tenant_id_school_id_role: { ... }
      }
    */

    // I'll try create first, if fails then it exists.
    // Or try deleteMany then create.

    // Safe approach: Delete existing 'admin' role for this user/tenant, then create.
    await prisma.user_roles.deleteMany({
      where: {
        user_id: id,
        tenant_id: tenant_id,
        role: ROLE_NAME,
      },
    });

    const result = await prisma.user_roles.create({
      data: {
        user_id: id,
        tenant_id: tenant_id,
        school_id: school_id, // can be null
        role: ROLE_NAME,
      },
    });

    console.log('Role Assigned Successfully:', result);
  } catch (e) {
    console.error('Error:', e);
  } finally {
    await prisma.$disconnect();
  }
}

main();
