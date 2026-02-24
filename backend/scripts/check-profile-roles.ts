/**
 * Check profile and roles for verify.final.01@brightpath.app
 */

import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  console.log('=== Profile and Roles Check ===\n');

  const profile = await prisma.profiles.findFirst({
    where: { email: 'verify.final.01@brightpath.app' },
  });

  if (!profile) {
    console.log('❌ Profile not found');
    return;
  }

  console.log('Profile:');
  console.log(`  ID: ${profile.id}`);
  console.log(`  Email: ${profile.email}`);
  console.log(`  Tenant ID: ${profile.tenant_id}`);
  console.log(`  School ID: ${profile.school_id}`);
  console.log(`  Onboarding: ${profile.onboarding_complete}`);

  // Check roles
  const roles = await prisma.user_roles.findMany({
    where: { user_id: profile.id },
  });

  console.log(`\nRoles (${roles.length}):`);
  for (const role of roles) {
    console.log(`  - ${role.role} (tenant: ${role.tenant_id})`);
  }

  // Check if user has admin role
  const hasAdmin = roles.some((r) =>
    ['admin', 'school_admin', 'teacher', 'principal'].includes(r.role),
  );
  if (!hasAdmin) {
    console.log(
      '\n⚠️ User does NOT have admin/teacher/principal role - adding school_admin...',
    );
    await prisma.user_roles.create({
      data: {
        user_id: profile.id,
        tenant_id: profile.tenant_id,
        role: 'school_admin',
      },
    });
    console.log('✅ Added school_admin role');
  } else {
    console.log('\n✅ User has required role for dashboard access');
  }

  console.log('\n=== Done ===');
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
