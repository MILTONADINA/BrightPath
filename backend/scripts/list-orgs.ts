/**
 * List organizations and assign one as school_id to profile
 */

import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  console.log('=== Listing Organizations ===\n');

  const orgs = await prisma.organizations.findMany({
    take: 20,
    select: {
      id: true,
      name: true,
      type: true,
      is_active: true,
    },
  });

  console.log(`Found ${orgs.length} organizations:\n`);
  for (const org of orgs) {
    console.log(`🏢 ${org.name}`);
    console.log(`   ID: ${org.id}`);
    console.log(`   Type: ${org.type}`);
    console.log(`   Active: ${org.is_active}`);
    console.log('');
  }

  // Get the verify.final.01 profile
  const profile = await prisma.profiles.findFirst({
    where: { email: 'verify.final.01@brightpath.app' },
  });

  if (profile && orgs.length > 0) {
    console.log(`\n--- Assigning organization to profile ---`);
    const firstOrg = orgs[0];

    await prisma.profiles.update({
      where: { id: profile.id },
      data: {
        school_id: firstOrg.id,
        onboarding_complete: true,
      },
    });

    console.log(`✅ Assigned school_id (org): ${firstOrg.id}`);
    console.log(`✅ Set onboarding_complete to: true`);
  } else if (orgs.length === 0) {
    console.log('\n⚠️ No organizations found. Creating one...');

    const newOrg = await prisma.organizations.create({
      data: {
        tenant_id: profile?.tenant_id!,
        name: 'Default Organization',
        type: 'school_group',
        is_active: true,
      },
    });

    await prisma.profiles.update({
      where: { id: profile!.id },
      data: {
        school_id: newOrg.id,
        onboarding_complete: true,
      },
    });

    console.log(`✅ Created org and assigned school_id: ${newOrg.id}`);
  }

  console.log('\n=== Done ===');
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
