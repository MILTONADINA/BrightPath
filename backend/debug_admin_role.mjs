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
  console.log(`Debug: Checking User ${email}`);

  try {
    const user = await prisma.profiles.findFirst({
      where: { email },
    });

    if (!user) {
      console.error('User NOT FOUND');
      return;
    }

    console.log('User Found:', user.id);
    console.log('Tenant ID:', user.tenant_id);
    console.log('Organization ID (school_id):', user.school_id || 'N/A');

    const roles = await prisma.user_roles.findMany({
      where: { user_id: user.id },
    });
    console.log('Roles:', JSON.stringify(roles, null, 2));

    if (!user) {
      console.error('User NOT FOUND');
      return;
    }

    console.log('User Found:', user.id);
    console.log('Tenant ID:', user.tenant_id);
    console.log('Organization ID (school_id):', user.school_id || 'N/A');
    console.log('Roles:', JSON.stringify(user.user_roles, null, 2));

    // Check Organization existence
    if (user.tenant_id) {
      const org = await prisma.organizations.findFirst({
        where: { tenant_id: user.tenant_id },
      });
      console.log('Organization in DB:', org ? org.id : 'NOT FOUND');
    }
  } catch (e) {
    console.error('Error:', e);
  } finally {
    await prisma.$disconnect();
  }
}

main();
