import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  const policies = await prisma.$queryRawUnsafe(`
    SELECT tablename, policyname, permissive, roles, cmd, qual, with_check 
    FROM pg_policies 
    WHERE schemaname = 'public' 
      AND tablename IN ('plan_instances', 'tenant_subscription', 'tenants')
  `);
  console.log(JSON.stringify(policies, null, 2));
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
