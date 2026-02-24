import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient({
  datasources: {
    db: {
      url: process.env.DIRECT_URL,
    },
  },
});

async function main() {
  const email = 'admin@test.schoolhub';
  console.log(`Checking data for ${email}...`);

  const profile = await prisma.profiles.findFirst({
    where: { email },
  });

  if (!profile) {
    console.log('Profile NOT FOUND');
    return;
  }

  console.log('Profile found:', {
    id: profile.id,
    onboarding_complete: profile.onboarding_complete,
    tenant_id: profile.tenant_id,
  });

  // @ts-ignore
  const roles = await (prisma as any).user_roles.findMany({
    where: { user_id: profile.id },
  });

  console.log('User Roles (via Prisma):', roles);

  if (roles.length === 0) {
    console.log('WARNING: No roles found!');
  }

  // Check indexes
  const indexes = await prisma.$queryRaw`
    SELECT * FROM pg_indexes WHERE tablename = 'user_roles' AND schemaname = 'auth';
  `;
  console.log('Indexes on auth.user_roles:', indexes);

  // Check total count
  const count = await prisma.$queryRaw`SELECT count(*) FROM auth.user_roles`;
  console.log('Total user_roles count:', count);
}

main()
  .catch((e) => console.error(e))
  .finally(async () => {
    await prisma.$disconnect();
  });
