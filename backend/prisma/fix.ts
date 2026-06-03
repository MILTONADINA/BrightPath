import { PrismaClient } from '@prisma/client';
import { Pool } from 'pg';
import { PrismaPg } from '@prisma/adapter-pg';

const pool = new Pool({ connectionString: process.env.DATABASE_URL ?? '' });
const adapter = new PrismaPg(pool, { schema: 'public' });
const prisma = new PrismaClient({ adapter });

async function main() {
  const userId = 'e333ac13-e689-4c4b-a537-065170aa6e38'; // admin user id from auth
  const email = 'admin@test.schoolhub';
  const tenantId = '11111111-1111-1111-1111-111111111111';
  const orgId = '22222222-2222-2222-2222-222222222222';

  // 1. Ensure Tenant
  console.log('Ensuring Tenant...');
  await prisma.tenants.upsert({
    where: { id: tenantId },
    create: {
      id: tenantId,
      name: 'BrightPath Test School',
      type: 'school',
      slug: 'test-school-fix',
      country_code: 'KE',
      status: 'active',
      subscription_status: 'active',
    },
    update: {},
  });

  // 2. Ensure Org
  console.log('Ensuring Organization...');
  await prisma.organizations.upsert({
    where: { id: orgId },
    create: {
      id: orgId,
      tenant_id: tenantId,
      name: 'BrightPath Main Campus',
      code: 'MAIN',
      type: 'main_campus',
    },
    update: {},
  });

  // 3. Ensure User Role
  console.log('Ensuring User Role...');
  // @ts-ignore
  const existingRole = await prisma.user_roles.findFirst({
    where: {
      user_id: userId,
      tenant_id: tenantId,
      role: 'school_admin',
    },
  });

  if (!existingRole) {
    console.log('Creating User Role...');
    // @ts-ignore
    await prisma.user_roles.create({
      data: {
        user_id: userId,
        tenant_id: tenantId,
        organization_id: orgId,
        role: 'school_admin',
      },
    });
  } else {
    console.log('User Role already exists.');
  }

  console.log(`Upserting profile for user: ${userId}`);

  const profile = await prisma.profiles.upsert({
    where: { id: userId },
    create: {
      id: userId,
      tenant_id: tenantId,
      school_id: orgId,
      email: email,
      full_name: 'Test Admin',
      onboarding_complete: true,
      status: 'active',
    },
    update: {
      onboarding_complete: true,
      status: 'active',
    },
  });

  console.log('Successfully upserted Profile via Prisma');

  // Also update onboarding_state
  await prisma.onboarding_state.upsert({
    where: {
      user_id_persona: {
        user_id: profile.id,
        persona: 'school_admin',
      },
    },
    update: {
      current_step: 12,
      completed_at: new Date(),
    },
    create: {
      user_id: profile.id,
      tenant_id: profile.tenant_id!,
      persona: 'school_admin',
      current_step: 12,
      completed_at: new Date(),
    },
  });

  console.log('Successfully updated via Prisma');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
