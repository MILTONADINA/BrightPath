import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  const userId = 'e333ac13-e689-4c4b-a537-065170aa6e38';
  const tenantId = '11111111-1111-1111-1111-111111111111';

  console.log(`Syncing user ${userId} to public.users...`);

  try {
    // Confirmed required columns: email, first_name, last_name, id

    // Note: We use specific explicit casting to UUID to avoid string errors
    const result = await prisma.$executeRaw`
      INSERT INTO public.users (id, tenant_id, email, first_name, last_name)
      VALUES (
        ${userId}::uuid, 
        ${tenantId}::uuid, 
        'admin@test.schoolhub', 
        'Test', 
        'Admin'
      )
      ON CONFLICT (id) DO UPDATE SET 
        tenant_id = EXCLUDED.tenant_id,
        email = EXCLUDED.email,
        first_name = EXCLUDED.first_name,
        last_name = EXCLUDED.last_name;
    `;

    console.log('Sync Result:', result); // Returns count
    console.log('Successfully synced admin user to public.users');
  } catch (error) {
    console.error('Error syncing user:', error);
  } finally {
    await prisma.$disconnect();
  }
}

main();
