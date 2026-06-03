/**
 * Check auth.users and fix test accounts
 */

import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  console.log('=== Checking Auth Users ===\n');

  // Query auth.users table directly (Prisma has auth_users model)
  console.log('--- AUTH.USERS (first 20) ---');
  try {
    const authUsers = await prisma.auth_users.findMany({
      select: {
        id: true,
        email: true,
        created_at: true,
        email_confirmed_at: true,
      },
      take: 20,
    });

    if (authUsers.length > 0) {
      console.log(`Found ${authUsers.length} auth users:`);
      for (const u of authUsers) {
        const hasProfile = await prisma.profiles.findFirst({
          where: { id: u.id },
        });
        const hasRoles = await prisma.user_roles.findMany({
          where: { user_id: u.id },
        });
        console.log(`  📧 ${u.email}`);
        console.log(`     id: ${u.id}`);
        console.log(
          `     email_confirmed: ${u.email_confirmed_at ? 'yes' : 'no'}`,
        );
        console.log(`     has_profile: ${hasProfile ? 'yes' : 'no'}`);
        console.log(
          `     roles: ${hasRoles.length > 0 ? hasRoles.map((r) => r.role).join(', ') : 'none'}`,
        );
        console.log('');
      }
    } else {
      console.log('No auth users found');
    }
  } catch (error) {
    console.error('Error fetching auth users:', error);
  }

  // Count profiles vs auth users
  console.log('--- COUNTS ---');
  const profileCount = await prisma.profiles.count();
  const authUserCount = await prisma.auth_users.count();
  console.log(`Profiles: ${profileCount}`);
  console.log(`Auth Users: ${authUserCount}`);

  console.log('\n=== Done ===');
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
