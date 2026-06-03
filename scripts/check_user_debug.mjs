
import { PrismaClient } from '@prisma/client';
const prisma = new PrismaClient();

async function checkUser(email) {
  try {
    const profile = await prisma.profiles.findFirst({
      where: { email },
    });
    console.log('Profile:', profile);
    
    // We can't check auth.users easily without Supabase admin client or raw query, 
    // but knowing if the profile exists is a good start.
  } catch (e) {
    console.error(e);
  } finally {
    await prisma.$disconnect();
  }
}

checkUser('verify.final.01@brightpath.app');
