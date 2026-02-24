/**
 * Directly assign school_id to the verify.final.01 profile
 */

import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  const SCHOOL_ID = '52699274-5bc3-41b9-a8b4-12e6035b28a2';
  const PROFILE_EMAIL = 'verify.final.01@brightpath.app';

  console.log('=== Assigning School to Profile ===\n');

  // Get the profile
  const profile = await prisma.profiles.findFirst({
    where: { email: PROFILE_EMAIL },
  });

  if (!profile) {
    console.log('❌ Profile not found');
    return;
  }

  console.log(`Profile: ${profile.email}`);
  console.log(`Current school_id: ${profile.school_id}`);

  // Update the profile
  await prisma.profiles.update({
    where: { id: profile.id },
    data: {
      school_id: SCHOOL_ID,
      onboarding_complete: true,
    },
  });

  console.log(`✅ Updated school_id to: ${SCHOOL_ID}`);
  console.log(`✅ Set onboarding_complete to: true`);

  // Verify
  const updated = await prisma.profiles.findFirst({
    where: { id: profile.id },
  });

  console.log(`\nVerification:`);
  console.log(`  school_id: ${updated?.school_id}`);
  console.log(`  onboarding_complete: ${updated?.onboarding_complete}`);

  console.log('\n=== Done ===');
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
