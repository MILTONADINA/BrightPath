/**
 * List all accounts and their full state
 */

import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  console.log('=== Full Account State ===\n');

  // Get all profiles
  const profiles = await prisma.profiles.findMany({
    select: {
      id: true,
      email: true,
      full_name: true,
      tenant_id: true,
      onboarding_complete: true,
      status: true,
    },
    take: 20,
  });

  console.log(`Found ${profiles.length} profiles:\n`);

  for (const p of profiles) {
    console.log(`📧 ${p.email}`);
    console.log(`   ID: ${p.id}`);
    console.log(`   Name: ${p.full_name || 'N/A'}`);
    console.log(`   Tenant: ${p.tenant_id || 'None'}`);
    console.log(`   Onboarding: ${p.onboarding_complete}`);
    console.log(`   Status: ${p.status}`);

    // Get roles for this user
    const roles = await prisma.user_roles.findMany({
      where: { user_id: p.id },
      select: { role: true, tenant_id: true },
    });

    if (roles.length > 0) {
      console.log(`   Roles: ${roles.map((r) => r.role).join(', ')}`);
    } else {
      console.log(`   Roles: ❌ NONE (will redirect to /setup-required)`);
    }
    console.log('');
  }

  // List tenants
  console.log('--- TENANTS ---');
  const tenants = await prisma.tenants.findMany({
    select: { id: true, name: true, status: true },
    take: 5,
  });
  tenants.forEach((t) => console.log(`  ${t.name} (${t.id}) - ${t.status}`));

  console.log('\n=== Done ===');
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
