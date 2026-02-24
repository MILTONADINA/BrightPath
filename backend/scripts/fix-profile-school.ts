/**
 * Check and fix the verify.final.01 profile with school_id
 */

import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  console.log('=== Checking Profile Data ===\n');

  // Find the verify.final.01 profile
  const profile = await prisma.profiles.findFirst({
    where: { email: 'verify.final.01@brightpath.app' },
  });

  if (!profile) {
    console.log('❌ Profile not found');
    return;
  }

  console.log('Found profile:');
  console.log(`  ID: ${profile.id}`);
  console.log(`  Email: ${profile.email}`);
  console.log(`  Tenant ID: ${profile.tenant_id}`);
  console.log(`  School ID: ${profile.school_id}`);
  console.log(`  Onboarding Complete: ${profile.onboarding_complete}`);

  // Check if school exists for this tenant
  const schools = await prisma.schools.findMany({
    where: { tenant_id: profile.tenant_id || undefined },
    take: 5,
  });

  console.log(`\nSchools in tenant: ${schools.length}`);
  schools.forEach((s) => console.log(`  - ${s.name} (${s.id})`));

  // If no school_id but schools exist, assign the first one
  if (!profile.school_id && schools.length > 0) {
    console.log('\n⚠️ Profile missing school_id, assigning first school...');
    await prisma.profiles.update({
      where: { id: profile.id },
      data: { school_id: schools[0].id },
    });
    console.log(`✅ Assigned school_id: ${schools[0].id}`);
  } else if (!profile.school_id && schools.length === 0) {
    console.log('\n⚠️ No schools in tenant. Creating a default school...');

    // Create a default school with only required fields
    const newSchool = await prisma.schools.create({
      data: {
        tenant_id: profile.tenant_id!,
        name: 'Default School',
        code: 'DS001',
        is_active: true,
      },
    });

    await prisma.profiles.update({
      where: { id: profile.id },
      data: { school_id: newSchool.id },
    });
    console.log(`✅ Created and assigned school_id: ${newSchool.id}`);
  } else {
    console.log('\n✅ Profile already has school_id assigned');
  }

  // Verify the fix
  const updatedProfile = await prisma.profiles.findFirst({
    where: { id: profile.id },
  });
  console.log(`\nUpdated profile school_id: ${updatedProfile?.school_id}`);

  console.log('\n=== Done ===');
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
