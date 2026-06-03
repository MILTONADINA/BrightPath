import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  const keys = Object.keys(prisma);
  const models = keys.filter((k) => !k.startsWith('_') && !k.startsWith('$'));
  console.log('Available Models:', models.join(', '));
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
