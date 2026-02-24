import { createClient } from '@supabase/supabase-js';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();
const S_URL = process.env.VITE_SUPABASE_URL || '';
const S_KEY = process.env.VITE_SUPABASE_PUBLISHABLE_KEY || '';

if (!S_URL || !S_KEY) {
  console.error('Missing Supabase env vars');
  process.exit(1);
}

const supabase = createClient(S_URL, S_KEY);

async function main() {
  try {
    console.log('1. Starting Signup Verification...');

    const timestamp = Date.now();
    const email = `signup.test.${timestamp}@test.schoolhub`;
    const password = 'Test@2025!';

    console.log(`   Attempting to sign up user: ${email}`);

    // 1. Sign Up
    const { data: authData, error: authError } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: {
          full_name: 'Signup Tester',
          role: 'school_admin',
        },
      },
    });

    if (authError) {
      throw new Error(`Signup failed: ${authError.message}`);
    }

    if (!authData.user) {
      throw new Error('Signup succeeded but returned no user data');
    }

    const userId = authData.user.id;
    console.log(`   User created in Supabase. ID: ${userId}`);

    // 2. Trigger Profile Creation via Backend API
    console.log('2. Triggering Profile Creation via Backend API...');

    // Get token
    const { data: sessionData } = await supabase.auth.getSession();
    const token =
      sessionData.session?.access_token || authData.session?.access_token;

    if (!token) throw new Error('No access token available');

    const apiRes = await fetch('http://localhost:3000/users/me/profile', {
      headers: { Authorization: `Bearer ${token}` },
    });

    if (apiRes.ok) {
      console.log('   API call successful (Profile Created/Retrieved).');
    } else {
      const txt = await apiRes.text();
      console.warn(`   API returned ${apiRes.status}: ${txt}`);
    }

    // 3. Verifying Profile Creation (DB)...
    console.log('3. Verifying Profile Creation (DB)...');

    let profile = null;
    let attempts = 0;
    const maxAttempts = 5;

    while (!profile && attempts < maxAttempts) {
      attempts++;
      console.log(`   Attempt ${attempts}/${maxAttempts} to find profile...`);
      profile = await prisma.profiles.findUnique({
        where: { id: userId },
      });
      if (!profile) {
        await new Promise((r) => setTimeout(r, 1000));
      }
    }

    if (!profile) {
      // Fallback check: maybe it's in public_users if migration wasn't full?
      // But we are supposed to use profiles.
      throw new Error('Profile was not created in database after signup.');
    }

    console.log('   Profile found:', profile.id);
    console.log('   Profile Email:', profile.email);
    console.log('   Profile Role:', profile.role);

    // 3. Verify Login
    console.log('3. Verifying Login...');
    const { data: loginData, error: loginError } =
      await supabase.auth.signInWithPassword({
        email,
        password,
      });

    if (loginError) {
      throw new Error(`Login failed: ${loginError.message}`);
    }

    console.log('   Login successful.');
    console.log('VERIFICATION SUCCESSFUL');
  } catch (err) {
    console.error('VERIFICATION FAILED:', err);
    process.exit(1);
  } finally {
    await prisma.$disconnect();
  }
}

main();
