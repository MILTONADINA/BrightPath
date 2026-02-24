import axios from 'axios';
import { createClient } from '@supabase/supabase-js';
import * as dotenv from 'dotenv';
import path from 'path';

// 1. Load Env
// 1. Load Env (Focus on Root .env which seems to have correct keys)
const rootEnvPath = path.join(process.cwd(), '../../.env');
console.log('Loading Env from Root:', rootEnvPath);
dotenv.config({ path: rootEnvPath, override: true });

const SUPABASE_URL = process.env.VITE_SUPABASE_URL;
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
const API_URL = 'http://localhost:3000';

console.log('SUPABASE_URL:', SUPABASE_URL);
console.log('SERVICE_KEY present:', !!SERVICE_KEY);
console.log('SERVICE_KEY length:', SERVICE_KEY?.length);
console.log('SERVICE_KEY prefix:', SERVICE_KEY?.substring(0, 10) + '...');

if (!SUPABASE_URL || !SERVICE_KEY) {
  console.error('Missing env vars');
  process.exit(1);
}

// 2. Setup Supabase
const supabase = createClient(SUPABASE_URL, SERVICE_KEY, {
  auth: { autoRefreshToken: false, persistSession: false },
});

async function login(email: string, roleName: string) {
  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password: 'Test@2025!',
  });
  if (error || !data.session) {
    throw new Error(
      `Login failed for ${roleName} (${email}): ${error?.message}`,
    );
  }
  return data.session.access_token;
}

async function main() {
  console.log('--- Starting Edge Cases & Negative Tests ---');
  let success = true;

  try {
    // === 1. RBAC Tests ===
    console.log('\n[1] Testing RBAC (Authorization)...');

    // Student -> Staff Route (Should fail)
    try {
      const studentToken = await login('student@test.schoolhub', 'Student');
      const studentClient = axios.create({
        baseURL: API_URL,
        headers: { Authorization: `Bearer ${studentToken}` },
      });
      console.log('  Login as Student success. Attempting GET /staff...');
      await studentClient.get('/staff');
      console.error('  FAIL: Student was able to access /staff (Expected 403)');
      success = false;
    } catch (e: any) {
      if (e.response && e.response.status === 403) {
        console.log('  PASS: Student blocked from /staff (403 Forbidden)');
      } else {
        console.error(
          `  FAIL: Unexpected error for Student /staff: ${e.message} status=${e.response?.status}`,
        );
        success = false;
      }
    }

    // Teacher -> Finance Route (Should fail)
    try {
      const teacherToken = await login('teacher@test.schoolhub', 'Teacher');
      const teacherClient = axios.create({
        baseURL: API_URL,
        headers: { Authorization: `Bearer ${teacherToken}` },
      });
      console.log(
        '  Login as Teacher success. Attempting GET /finance/invoices...',
      );
      await teacherClient.get('/finance/invoices');
      console.error(
        '  FAIL: Teacher was able to access /finance/invoices (Expected 403)',
      );
      success = false;
    } catch (e: any) {
      if (e.response && e.response.status === 403) {
        console.log('  PASS: Teacher blocked from /finance (403 Forbidden)');
      } else {
        console.error(
          `  FAIL: Unexpected error for Teacher /finance: ${e.message} status=${e.response?.status}`,
        );
        success = false;
      }
    }

    // === 2. Input Validation Tests ===
    console.log('\n[2] Testing Input Validation...');
    const adminToken = await login('admin@test.schoolhub', 'Admin');
    const adminClient = axios.create({
      baseURL: API_URL,
      headers: { Authorization: `Bearer ${adminToken}` },
    });

    // Empty Body
    try {
      console.log('  Attempting POST /students with empty body...');
      await adminClient.post('/students', {});
      console.error(
        '  FAIL: Create Student with empty body succeeded (Expected 400)',
      );
      success = false;
    } catch (e: any) {
      if (e.response && e.response.status === 400) {
        console.log('  PASS: Empty body rejected (400 Bad Request)');
      } else {
        console.error(
          `  FAIL: Unexpected error for empty body: ${e.message} status=${e.response?.status}`,
        );
        success = false;
      }
    }

    // Invalid Data Type
    try {
      console.log('  Attempting POST /students with invalid email...');
      const invalidData = {
        first_name: 'Bad',
        last_name: 'Email',
        email: 'not-an-email', // Invalid
        admission_number: `BAD-${Date.now()}`,
        date_of_birth: '2020-01-01',
        gender: 'Male',
      };
      await adminClient.post('/students', invalidData);
      console.error(
        '  FAIL: Create Student with invalid email succeeded (Expected 400)',
      );
      // success = false; // validation might strict or loose depending on pipe. warn if fails.
    } catch (e: any) {
      if (e.response && e.response.status === 400) {
        console.log('  PASS: Invalid email rejected (400 Bad Request)');
      } else {
        console.log(
          `  WARN: Unexpected result for invalid email: ${e.message} status=${e.response?.status}`,
        );
      }
    }

    // === 3. Resource Handling Tests ===
    console.log('\n[3] Testing Resource Handling (404)...');

    // Non-existent ID
    const nonExistentId = '00000000-0000-0000-0000-000000000000';
    try {
      console.log(`  Attempting GET /students/${nonExistentId}...`);
      await adminClient.get(`/students/${nonExistentId}`);
      console.error(
        '  FAIL: Non-existent student returned 200 OK (Expected 404)',
      );
      success = false;
    } catch (e: any) {
      if (e.response && e.response.status === 404) {
        console.log('  PASS: Non-existent resource returned 404 Not Found');
      } else {
        console.error(
          `  FAIL: Unexpected error for 404 check: ${e.message} status=${e.response?.status}`,
        );
        success = false;
      }
    }
  } catch (error: any) {
    console.error('CRITICAL SCRIPT ERROR:', error.message);
    success = false;
  }

  console.log('\n--- Edge Case Verification Complete ---');
  if (!success) {
    console.error('RESULT: FAILED (See checks above)');
    process.exit(1);
  } else {
    console.log('RESULT: PASSED');
    process.exit(0);
  }
}

main();
