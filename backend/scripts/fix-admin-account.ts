/**
 * Fix the admin@test.schoolhub account with proper roles
 */

import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  console.log('=== Fixing Admin Test Account ===\n');

  // Find the admin@test.schoolhub profile
  const profile = await prisma.profiles.findFirst({
    where: { email: 'admin@test.schoolhub' },
  });

  if (!profile) {
    console.log('❌ Profile admin@test.schoolhub not found');
    return;
  }

  console.log('Found profile:');
  console.log(`  ID: ${profile.id}`);
  console.log(`  Email: ${profile.email}`);
  console.log(`  Tenant: ${profile.tenant_id}`);
  console.log(`  Onboarding Complete: ${profile.onboarding_complete}`);

  // Check existing roles
  const existingRoles = await prisma.user_roles.findMany({
    where: { user_id: profile.id },
  });

  console.log(`\nExisting roles: ${existingRoles.length}`);
  existingRoles.forEach((r) => console.log(`  - ${r.role}`));

  // Ensure we have a tenant
  const DEMO_TENANT_ID = '11111111-1111-1111-1111-111111111111';

  // Update profile to have tenant and onboarding complete
  if (!profile.tenant_id || !profile.onboarding_complete) {
    console.log('\nUpdating profile...');
    await prisma.profiles.update({
      where: { id: profile.id },
      data: {
        tenant_id: DEMO_TENANT_ID,
        onboarding_complete: true,
        status: 'active',
      },
    });
    console.log('✅ Profile updated');
  }

  // Ensure admin role exists
  if (existingRoles.length === 0) {
    console.log('\nAdding admin role...');
    await prisma.user_roles.create({
      data: {
        user_id: profile.id,
        role: 'admin',
        tenant_id: DEMO_TENANT_ID,
      },
    });
    console.log('✅ Admin role added');
  }

  // Verify the fix
  console.log('\n--- Verification ---');
  const updatedProfile = await prisma.profiles.findFirst({
    where: { id: profile.id },
  });
  const updatedRoles = await prisma.user_roles.findMany({
    where: { user_id: profile.id },
  });

  console.log(`Profile tenant_id: ${updatedProfile?.tenant_id}`);
  console.log(
    `Profile onboarding_complete: ${updatedProfile?.onboarding_complete}`,
  );
  console.log(`Roles: ${updatedRoles.map((r) => r.role).join(', ')}`);

  console.log('\n✅ Account should now be able to log in successfully!');
  console.log('Use: admin@test.schoolhub / testpass123');

  console.log('\n=== Done ===');
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
