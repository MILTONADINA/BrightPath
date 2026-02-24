import { PrismaClient } from '@prisma/client';
const prisma = new PrismaClient();

async function checkUser(email: string) {
  try {
    const profile = await prisma.profiles.findFirst({
      where: { email },
    });
    console.log('Profile:', profile);

    if (!profile) {
      console.log('User not found in profiles.');
      // Check if any user exists to verify DB connection
      const count = await prisma.profiles.count();
      console.log('Total profiles:', count);
    }
  } catch (e) {
    console.error(e);
  } finally {
    await prisma.$disconnect();
  }
}

checkUser('verify.final.01@brightpath.app');
