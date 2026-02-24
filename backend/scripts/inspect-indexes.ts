import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  console.log('--- INSPECTING INDEXES ---');

  const indexes = await prisma.$queryRaw`
    SELECT indexname, indexdef
    FROM pg_indexes
    WHERE tablename = 'onboarding_state' AND schemaname = 'public';
  `;
  console.log('Onboarding State Indexes:', indexes);
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
