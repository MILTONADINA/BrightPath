import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  const email = 'admin@test.schoolhub';
  console.log(`Checking public.users for email: ${email}`);

  try {
    // We need to query public.users directly. Prisma might not have this model mapped if it's a raw SQL relation or manually managed.
    // However, if it's in the schema, we can check.
    // If not, we use $queryRaw.

    // Check if 'user' model exists in Prisma, usually it maps to 'users' table if configured, but often Supabase projects isolate auth.
    // Assuming 'User' or 'PublicUser' model exists?
    // Let's try raw SQL to be safe and independent of Prisma schema details for *this* specific table which might be external.

    const result = await prisma.$queryRaw`
      SELECT * FROM public.users WHERE email = ${email}
    `;

    console.log('Result from public.users:', result);

    // Also check auth.users if possible (usually restricted, but service_role can access)
    // Actually, cannot easily query auth.users via simple SQL connection unless using supabase-admin or superuser.
    // But verified login works, so auth.users must exist.
  } catch (error) {
    console.error('Error querying public.users:', error);
  } finally {
    await prisma.$disconnect();
  }
}

main();
