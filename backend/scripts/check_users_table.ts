import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  const usersTable = await prisma.$queryRaw`
    SELECT EXISTS (
      SELECT FROM information_schema.tables 
      WHERE table_schema = 'public' 
      AND table_name = 'users'
    );
  `;
  console.log('public.users exists:', usersTable);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
