/**
 * List all user roles for multi-role testing
 */

import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  console.log('=== User Roles in System ===\n');

  // Get all roles with user info via raw SQL
  const roles = (await prisma.$queryRaw`
    SELECT ur.user_id, ur.role, ur.tenant_id, p.email
    FROM user_roles ur
    LEFT JOIN profiles p ON p.id = ur.user_id
    ORDER BY ur.created_at DESC
    LIMIT 20
  `) as any[];

  for (const r of roles) {
    console.log(`📧 ${r.email || 'unknown'}`);
    console.log(`   Role: ${r.role}`);
    console.log(`   Tenant: ${r.tenant_id}`);
    console.log('');
  }

  // Distinct roles
  const distinctRoles = await prisma.user_roles.findMany({
    distinct: ['role'],
    select: { role: true },
  });

  console.log('=== Distinct Roles ===');
  console.log(distinctRoles.map((r) => r.role).join(', '));

  console.log('\n=== Done ===');
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
