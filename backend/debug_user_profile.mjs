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

async function run() {
  try {
    console.log('Connecting...');
    await prisma.$connect();

    const email = 'admin_new@brightpath.com';

    // Raw SQL to get user_roles and org_users
    console.log('Executing Raw Query...');

    const users = await prisma.$queryRaw`
            SELECT id, email FROM auth_users WHERE email = ${email}
        `;

    if (users.length === 0) {
      console.log('User not found');
      return;
    }

    const userId = users[0].id;
    console.log('User ID:', userId);

    const roles = await prisma.$queryRaw`
            SELECT * FROM user_roles WHERE user_id = ${userId}::uuid
        `;
    console.log('Roles:', roles);

    const orgUsers = await prisma.$queryRaw`
            SELECT * FROM org_users WHERE user_id = ${userId}::uuid
        `;
    console.log('Org Users:', orgUsers);

    const profiles = await prisma.$queryRaw`
            SELECT id, tenant_id, school_id FROM profiles WHERE id = ${userId}::uuid
        `;
    console.log('Profile:', profiles);
  } catch (e) {
    console.error('ERROR:', e);
  } finally {
    await prisma.$disconnect();
  }
}

run();
