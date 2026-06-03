/**
 * Add teacher, parent, student roles to test user for multi-role testing
 */

import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const testEmail = 'verify.final.01@brightpath.app';

async function main() {
  console.log('=== Adding Test Roles ===\n');

  // Find the test user profile via raw SQL
  const profiles = (await prisma.$queryRaw`
    SELECT id, email, tenant_id FROM profiles WHERE email = ${testEmail} LIMIT 1
  `) as any[];

  if (profiles.length === 0) {
    console.log('❌ Test profile not found');
    return;
  }

  const profile = profiles[0];
  console.log(`Found profile: ${profile.email}`);
  console.log(`  ID: ${profile.id}`);
  console.log(`  Tenant: ${profile.tenant_id}\n`);

  // Current roles
  const currentRoles = await prisma.user_roles.findMany({
    where: { user_id: profile.id },
    select: { role: true },
  });
  console.log(`Current roles: ${currentRoles.map((r) => r.role).join(', ')}`);

  const rolesToAdd = ['teacher', 'parent', 'student'];
  const existingRoles = currentRoles.map((r) => r.role);

  for (const role of rolesToAdd) {
    if (existingRoles.includes(role)) {
      console.log(`✓ Already has role: ${role}`);
    } else {
      await prisma.user_roles.create({
        data: {
          user_id: profile.id,
          tenant_id: profile.tenant_id,
          role: role,
        },
      });
      console.log(`✅ Added role: ${role}`);
    }
  }

  // Verify final roles
  const finalRoles = await prisma.user_roles.findMany({
    where: { user_id: profile.id },
    select: { role: true },
  });
  console.log(`\nFinal roles: ${finalRoles.map((r) => r.role).join(', ')}`);

  console.log('\n=== Done ===');
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
