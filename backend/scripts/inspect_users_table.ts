import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  console.log('Inspecting public.users table schema...');

  try {
    const columns = await prisma.$queryRaw`
      SELECT column_name, data_type, is_nullable, column_default
      FROM information_schema.columns
      WHERE table_schema = 'public' AND table_name = 'users'
      AND is_nullable = 'NO'
      AND column_default IS NULL
      ORDER BY ordinal_position;
    `;

    console.log('Columns:', JSON.stringify(columns, null, 2));
  } catch (error) {
    console.error('Error inspecting table:', error);
  } finally {
    await prisma.$disconnect();
  }
}

main();
