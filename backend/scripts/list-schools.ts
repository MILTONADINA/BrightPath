/**
 * List all schools and their tenants
 */

import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  console.log('=== Listing All Schools ===\n');

  const schools = await prisma.schools.findMany({
    take: 20,
    select: {
      id: true,
      name: true,
      code: true,
      tenant_id: true,
      is_active: true,
    },
  });

  console.log(`Found ${schools.length} schools:\n`);
  for (const school of schools) {
    console.log(`📚 ${school.name}`);
    console.log(`   ID: ${school.id}`);
    console.log(`   Code: ${school.code}`);
    console.log(`   Tenant: ${school.tenant_id}`);
    console.log(`   Active: ${school.is_active}`);
    console.log('');
  }

  // Get the verify.final.01 profile tenant
  const profile = await prisma.profiles.findFirst({
    where: { email: 'verify.final.01@brightpath.app' },
  });

  if (profile) {
    console.log(`\n--- Profile Tenant: ${profile.tenant_id} ---`);

    // Find a school in this tenant
    const tenantSchools = schools.filter(
      (s) => s.tenant_id === profile.tenant_id,
    );
    if (tenantSchools.length > 0) {
      console.log('Found school in same tenant, assigning...');
      await prisma.profiles.update({
        where: { id: profile.id },
        data: { school_id: tenantSchools[0].id },
      });
      console.log(`✅ Assigned school_id: ${tenantSchools[0].id}`);
    } else {
      console.log('No school in same tenant.');
      // Just use ANY active school for now
      const anySchool = schools.find((s) => s.is_active);
      if (anySchool) {
        console.log(`Using school from different tenant: ${anySchool.name}`);
        // Update tenant_id to match the school
        await prisma.profiles.update({
          where: { id: profile.id },
          data: {
            school_id: anySchool.id,
            tenant_id: anySchool.tenant_id,
          },
        });
        console.log(
          `✅ Assigned school_id: ${anySchool.id} and updated tenant_id`,
        );
      }
    }
  }

  console.log('\n=== Done ===');
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
