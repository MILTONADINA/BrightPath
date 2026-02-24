import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  console.log('Checking RLS Policies...');

  const policies = await prisma.$queryRaw`
    SELECT schemaname, tablename, policyname, cmd, qual, with_check
    FROM pg_policies
    WHERE tablename IN ('profiles', 'user_roles', 'onboarding_state')
    ORDER BY tablename, policyname;
  `;

  console.log(JSON.stringify(policies, null, 2));
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
