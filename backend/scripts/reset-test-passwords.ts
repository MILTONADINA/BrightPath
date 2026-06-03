/**
 * Reset password for test accounts using Supabase Admin API
 * Uses fetch to call the Admin API directly
 */

import * as dotenv from 'dotenv';
import { resolve } from 'path';

dotenv.config({ path: resolve(__dirname, '../.env') });

const supabaseUrl = process.env.VITE_SUPABASE_URL;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !serviceRoleKey) {
  console.error('Missing env vars');
  process.exit(1);
}

const TEST_PASSWORD = 'TestAdmin2026!';

async function updateUserPassword(
  userId: string,
  email: string,
  password: string,
): Promise<boolean> {
  const response = await fetch(`${supabaseUrl}/auth/v1/admin/users/${userId}`, {
    method: 'PUT',
    headers: {
      Authorization: `Bearer ${serviceRoleKey}`,
      apikey: serviceRoleKey,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      password: password,
      email_confirm: true,
    }),
  });

  if (!response.ok) {
    const error = await response.text();
    console.error(`Failed to update ${email}: ${error}`);
    return false;
  }

  console.log(`✅ Password updated for ${email}`);
  return true;
}

async function listUsers(): Promise<any[]> {
  const response = await fetch(
    `${supabaseUrl}/auth/v1/admin/users?per_page=100`,
    {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${serviceRoleKey}`,
        apikey: serviceRoleKey,
      },
    },
  );

  if (!response.ok) {
    const error = await response.text();
    console.error(`Failed to list users: ${error}`);
    return [];
  }

  const data = await response.json();
  return data.users || data;
}

async function main() {
  console.log('=== Supabase Admin API User Management ===\n');
  console.log('Supabase URL:', supabaseUrl);

  // Find users that we want to update
  const targetEmails = [
    'admin@test.schoolhub',
    'student@test.schoolhub',
    'teacher@test.schoolhub',
    'verify.final.01@brightpath.app',
  ];

  console.log('\nListing all users...');
  const users = await listUsers();

  if (users.length === 0) {
    console.log('No users found or API call failed');
    return;
  }

  console.log(`Found ${users.length} total users\n`);

  // Find and update target accounts
  for (const email of targetEmails) {
    const user = users.find((u: any) => u.email === email);
    if (user) {
      console.log(`Found ${email} (${user.id})`);
      await updateUserPassword(user.id, email, TEST_PASSWORD);
    } else {
      console.log(`⚠️ User ${email} not found in auth`);
    }
  }

  console.log('\n=== Done ===');
  console.log('You can now login with password: testpass123');
}

main().catch(console.error);
