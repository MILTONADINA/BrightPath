import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  const email = 'admin@test.schoolhub';
  console.log(`Checking user: ${email}`);

  const profiles = await prisma.profiles.findMany();
  const adminProfile = profiles.find((p) => p.email === email);

  if (!adminProfile) {
    console.error('Admin profile not found in prisma.profiles!');
    return;
  }

  console.log('Admin Profile:', adminProfile);

  // Check roles
  const roles = await prisma.user_roles.findMany({
    where: { user_id: adminProfile.id },
  });
  console.log('User Roles:', roles);

  if (!adminProfile.tenant_id) {
    console.error('CRITICAL: tenant_id is missing!');
  } else {
    console.log(`tenant_id: ${adminProfile.tenant_id}`);

    // Check Tenant
    const tenant = await prisma.tenants.findUnique({
      where: { id: adminProfile.tenant_id },
    });
    console.log('Tenant:', tenant);
  }

  // Check Onboarding State
  const onboardingState = await prisma.onboarding_state.findMany({
    where: { user_id: adminProfile.id },
  });
  console.log('Onboarding State:', onboardingState);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
