import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  console.log('--- INSPECTING COLUMNS ---');

  const orgUserCols = await prisma.$queryRaw`
    SELECT column_name, data_type 
    FROM information_schema.columns 
    WHERE table_name = 'org_users' AND table_schema = 'public';
  `;
  console.log('Org Users Columns:', orgUserCols);

  const onboardingCols = await prisma.$queryRaw`
    SELECT column_name, data_type 
    FROM information_schema.columns 
    WHERE table_name = 'onboarding_state' AND table_schema = 'public';
  `;
  console.log('Onboarding State Columns:', onboardingCols);
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
