/**
 * Use Prisma to query and fix the test account
 */

import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();
const TEST_EMAIL = 'qa.test.admin@brightpath.app';

async function main() {
  console.log('=== Checking and Fixing Test Account ===\n');

  // 1. Find the test account profile
  console.log(`Looking for profile with email: ${TEST_EMAIL}`);
  const profile = await prisma.profiles.findFirst({
    where: { email: TEST_EMAIL },
    include: {
      tenants: true,
    },
  });

  if (!profile) {
    console.log('❌ Profile not found!');

    // List all available profiles
    console.log('\nAll profiles in database:');
    const allProfiles = await prisma.profiles.findMany({
      select: { id: true, email: true, full_name: true, tenant_id: true },
      take: 20,
    });
    allProfiles.forEach((p) => console.log(`  - ${p.email} (${p.id})`));

    return;
  }

  console.log('✅ Profile found:');
  console.log(`  ID: ${profile.id}`);
  console.log(`  Email: ${profile.email}`);
  console.log(`  Full Name: ${profile.full_name}`);
  console.log(`  Tenant ID: ${profile.tenant_id}`);
  console.log(`  Onboarding Complete: ${profile.onboarding_complete}`);
  console.log(`  Status: ${profile.status}`);

  // 2. Check user_roles
  console.log('\nChecking user_roles...');
  const roles = await prisma.user_roles.findMany({
    where: { user_id: profile.id },
  });

  if (roles.length === 0) {
    console.log(
      '⚠️ No roles found! This is why user gets redirected to /setup-required',
    );

    // Get or find a tenant
    let tenantId = profile.tenant_id;

    if (!tenantId) {
      console.log('\nLooking for available tenants...');
      const tenant = await prisma.tenants.findFirst({
        where: { status: 'active' },
      });

      if (tenant) {
        tenantId = tenant.id;
        console.log(`Found tenant: ${tenant.name} (${tenant.id})`);

        // Update profile with tenant
        await prisma.profiles.update({
          where: { id: profile.id },
          data: {
            tenant_id: tenantId,
            onboarding_complete: true,
          },
        });
        console.log(
          '✅ Updated profile with tenant_id and onboarding_complete=true',
        );
      } else {
        console.log('❌ No tenants found. Cannot assign role without tenant.');
        return;
      }
    }

    // Assign admin role
    console.log(`\nAssigning 'admin' role for tenant ${tenantId}...`);
    await prisma.user_roles.create({
      data: {
        user_id: profile.id,
        role: 'admin',
        tenant_id: tenantId,
      },
    });
    console.log('✅ Role assigned successfully!');
  } else {
    console.log(`✅ User has ${roles.length} role(s):`);
    roles.forEach((r) => console.log(`  - ${r.role} (tenant: ${r.tenant_id})`));
  }

  // 3. Verify the fix
  console.log('\n--- Verification ---');
  const updatedProfile = await prisma.profiles.findFirst({
    where: { id: profile.id },
  });
  const updatedRoles = await prisma.user_roles.findMany({
    where: { user_id: profile.id },
  });

  console.log(
    `Profile onboarding_complete: ${updatedProfile?.onboarding_complete}`,
  );
  console.log(`Profile tenant_id: ${updatedProfile?.tenant_id}`);
  console.log(`Roles: ${updatedRoles.map((r) => r.role).join(', ') || 'none'}`);

  console.log('\n=== Done ===');
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
