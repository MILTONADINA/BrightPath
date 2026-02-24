/**
 * Use Prisma to query the database directly (bypasses RLS)
 */

import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  console.log('=== Database State Overview (via Prisma) ===\n');

  // 1. List all profiles
  console.log('--- PROFILES (first 20) ---');
  try {
    const profiles = await prisma.profiles.findMany({
      select: {
        id: true,
        email: true,
        full_name: true,
        tenant_id: true,
        onboarding_complete: true,
        status: true,
      },
      orderBy: { created_at: 'desc' },
      take: 20,
    });

    if (profiles.length > 0) {
      console.log(`Found ${profiles.length} profiles:`);
      profiles.forEach((p) => {
        console.log(
          `  ${p.email || 'no-email'} | tenant: ${p.tenant_id ? 'yes' : 'no'} | onboarding: ${p.onboarding_complete} | status: ${p.status}`,
        );
      });
    } else {
      console.log('  No profiles found');
    }
  } catch (error) {
    console.error('Error fetching profiles:', error);
  }

  // 2. List all user_roles
  console.log('\n--- USER_ROLES (first 20) ---');
  try {
    const roles = await prisma.user_roles.findMany({
      select: {
        user_id: true,
        role: true,
        tenant_id: true,
        school_id: true,
      },
      take: 20,
    });

    if (roles.length > 0) {
      console.log(`Found ${roles.length} user_roles:`);
      roles.forEach((r) => {
        console.log(
          `  user: ${r.user_id?.substring(0, 8)}... | role: ${r.role} | tenant: ${r.tenant_id || 'none'}`,
        );
      });
    } else {
      console.log('  No user_roles found');
    }
  } catch (error) {
    console.error('Error fetching roles:', error);
  }

  // 3. Search for test accounts by email pattern
  console.log('\n--- SEARCHING FOR TEST ACCOUNTS ---');
  try {
    const testProfiles = await prisma.profiles.findMany({
      where: {
        OR: [
          { email: { contains: 'qa', mode: 'insensitive' } },
          { email: { contains: 'test', mode: 'insensitive' } },
          { email: { contains: 'admin', mode: 'insensitive' } },
        ],
      },
      select: {
        id: true,
        email: true,
        full_name: true,
        tenant_id: true,
        onboarding_complete: true,
      },
      take: 10,
    });

    if (testProfiles.length > 0) {
      console.log('Found potential test accounts:');
      testProfiles.forEach((p) => {
        console.log(
          `  ${p.email} | id: ${p.id} | onboarding: ${p.onboarding_complete}`,
        );
      });
    } else {
      console.log('  No test accounts found by email pattern');
    }
  } catch (error) {
    console.error('Error searching:', error);
  }

  // 4. List tenants
  console.log('\n--- TENANTS (first 10) ---');
  try {
    const tenants = await prisma.tenants.findMany({
      select: {
        id: true,
        name: true,
        status: true,
      },
      take: 10,
    });

    if (tenants.length > 0) {
      console.log(`Found ${tenants.length} tenants:`);
      tenants.forEach((t) => {
        console.log(`  ${t.name} | status: ${t.status} | id: ${t.id}`);
      });
    } else {
      console.log('  No tenants found');
    }
  } catch (error) {
    console.error('Error fetching tenants:', error);
  }

  console.log('\n=== Done ===');
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
