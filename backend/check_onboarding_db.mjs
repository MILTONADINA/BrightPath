import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient({
  datasources: {
    db: {
      url:
        process.env.DATABASE_URL ||
        'postgresql://postgres.goyccjlekcczyyjipcqx:myltonnE%409906.%2C@aws-0-us-west-2.pooler.supabase.com:5432/postgres',
    },
  },
});

async function run() {
  try {
    await prisma.$connect();
    const email = 'admin_new@brightpath.com';

    // Get User ID from auth_users (raw query as we did before)
    const users =
      await prisma.$queryRaw`SELECT id FROM auth_users WHERE email = ${email}`;

    if (users.length === 0) {
      console.log('User not found');
      return;
    }
    const userId = users[0].id;
    console.log(`User ID: ${userId}`);

    // Check onboarding_state
    // Note: onboarding_state might not be in Prisma schema if it's a new table.
    // Using raw query to be safe.
    try {
      const states = await prisma.$queryRaw`
                SELECT * FROM onboarding_state WHERE user_id = ${userId}::uuid
            `;
      console.log('Onboarding States:', states);

      // Delete them if they exist effectively resetting state to "not started"
      // BUT wait, setup-required logic says:
      // "If onboardingState exists -> Redirect to Resume".
      // "If NO onboardingState exists ... ERROR: Account Setup Required".

      // So we DO NOT want to delete them if we want to simulate "Completed".
      // Actually, we want `completed_onboarding_state`.

      const completed = await prisma.$queryRaw`
                SELECT * FROM completed_onboarding_state WHERE user_id = ${userId}::uuid
            `;
      console.log('Completed States:', completed);
    } catch (e) {
      console.log('Table fetch error:', e.message);
    }
  } catch (e) {
    console.error(e);
  } finally {
    await prisma.$disconnect();
  }
}

run();
