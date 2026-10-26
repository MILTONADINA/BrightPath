#!/usr/bin/env node
/**
 * E2E Test Prerequisites Checker
 * Verifies all required infrastructure and setup before running tests
 */

import { createClient } from '@supabase/supabase-js';
import Redis from 'ioredis';
import { config } from 'dotenv';
import { existsSync } from 'fs';
import { join } from 'path';
import { fileURLToPath } from 'url';
import { dirname } from 'path';
import http from 'http';
import { assertNotProductionSupabase } from '../apps/portal/e2e/supabase-target.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// Load environment variables
const envLocalPath = join(__dirname, '..', '.env.local');
const envPath = join(__dirname, '..', '.env');

if (existsSync(envLocalPath)) {
  config({ path: envLocalPath });
  console.log('✓ Loaded .env.local');
} else if (existsSync(envPath)) {
  config({ path: envPath });
  console.log('✓ Loaded .env');
} else {
  console.warn('⚠️  No .env or .env.local found');
}

// INV-SEC-045: this checker lists auth users with a service-role key, so it must
// never be pointed at the live project, whatever .env or the shell supplies.
try {
  assertNotProductionSupabase({
    url: process.env.VITE_SUPABASE_URL,
    projectId: process.env.VITE_SUPABASE_PROJECT_ID,
    keys: [
      process.env.VITE_SUPABASE_PUBLISHABLE_KEY,
      process.env.VITE_SUPABASE_ANON_KEY,
      process.env.SUPABASE_SERVICE_ROLE_KEY,
    ],
  });
} catch (error) {
  console.error(`✗ ${error instanceof Error ? error.message : String(error)}`);
  process.exit(1);
}

interface CheckResult {
  name: string;
  passed: boolean;
  message: string;
  required: boolean;
}

const checks: CheckResult[] = [];

// Check Supabase connection
async function checkSupabase(): Promise<CheckResult> {
  const supabaseUrl = process.env.VITE_SUPABASE_URL;
  const supabaseKey = process.env.VITE_SUPABASE_PUBLISHABLE_KEY || process.env.VITE_SUPABASE_ANON_KEY;

  if (!supabaseUrl || !supabaseKey) {
    return {
      name: 'Supabase Configuration',
      passed: false,
      message: 'Missing VITE_SUPABASE_URL or VITE_SUPABASE_PUBLISHABLE_KEY in environment',
      required: true,
    };
  }

  try {
    const supabase = createClient(supabaseUrl, supabaseKey);
    const { error } = await supabase.from('profiles').select('id').limit(1);
    
    if (error) {
      return {
        name: 'Supabase Connection',
        passed: false,
        message: `Cannot connect to Supabase: ${error.message}`,
        required: true,
      };
    }

    return {
      name: 'Supabase Connection',
      passed: true,
      message: `Connected to ${supabaseUrl}`,
      required: true,
    };
  } catch (error) {
    return {
      name: 'Supabase Connection',
      passed: false,
      message: `Connection error: ${error instanceof Error ? error.message : String(error)}`,
      required: true,
    };
  }
}

// Check test users exist
async function checkTestUsers(): Promise<CheckResult> {
  const supabaseUrl = process.env.VITE_SUPABASE_URL;
  const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !supabaseServiceKey) {
    return {
      name: 'Test Users',
      passed: false,
      message: 'Missing SUPABASE_SERVICE_ROLE_KEY (required to check test users)',
      required: true,
    };
  }

  try {
    const supabase = createClient(supabaseUrl, supabaseServiceKey);
    const { data: users, error } = await supabase.auth.admin.listUsers();

    if (error) {
      return {
        name: 'Test Users',
        passed: false,
        message: `Cannot list users: ${error.message}`,
        required: true,
      };
    }

    const testEmails = [
      'platform.admin@test.schoolhub',
      'owner@test.schoolhub',
      'admin@test.schoolhub',
      'teacher@test.schoolhub',
      'student@test.schoolhub',
      'parent@test.schoolhub',
    ];

    const foundUsers = testEmails.filter(email => 
      users.users?.some(u => u.email === email)
    );

    if (foundUsers.length === 0) {
      return {
        name: 'Test Users',
        passed: false,
        message: 'No test users found. Run: npx tsx scripts/create-test-users.ts',
        required: true,
      };
    }

    return {
      name: 'Test Users',
      passed: true,
      message: `Found ${foundUsers.length}/${testEmails.length} test users`,
      required: true,
    };
  } catch (error) {
    return {
      name: 'Test Users',
      passed: false,
      message: `Error checking users: ${error instanceof Error ? error.message : String(error)}`,
      required: true,
    };
  }
}

// Check Redis connection
async function checkRedis(): Promise<CheckResult> {
  return new Promise((resolve) => {
    const redis = new Redis({
      host: process.env.REDIS_HOST || 'localhost',
      port: parseInt(process.env.REDIS_PORT || '6379'),
      password: process.env.REDIS_PASSWORD || '***REMOVED***',
      connectTimeout: 3000,
      lazyConnect: true,
    });

    redis.connect()
      .then(() => redis.ping())
      .then((pong) => {
        redis.quit().catch(() => {});
        if (pong === 'PONG') {
          resolve({
            name: 'Redis',
            passed: true,
            message: 'Redis is running and accessible',
            required: false, // Optional for most tests
          });
        } else {
          resolve({
            name: 'Redis',
            passed: false,
            message: 'Redis ping failed',
            required: false,
          });
        }
      })
      .catch(() => {
        redis.quit().catch(() => {});
        resolve({
          name: 'Redis',
          passed: false,
          message: 'Redis is not running. Run: docker compose up -d redis (optional for most tests)',
          required: false,
        });
      });
  });
}

// Check backend server
async function checkBackendServer(): Promise<CheckResult> {
  return new Promise((resolve) => {
    const backendUrl = process.env.BACKEND_URL || 'http://localhost:3000';
    const url = new URL(backendUrl);
    
    const req = http.request({
      hostname: url.hostname,
      port: url.port || 3001,
      path: '/api/v1/health',
      method: 'GET',
      timeout: 3000,
    }, (_res) => {
      resolve({
        name: 'Backend Server',
        passed: true,
        message: `Backend server is running at ${backendUrl}`,
        required: false, // Only required for some tests
      });
    });

    req.on('error', () => {
      resolve({
        name: 'Backend Server',
        passed: false,
        message: `Backend server not running at ${backendUrl}. Run: pnpm --filter backend dev (optional for most tests)`,
        required: false,
      });
    });

    req.on('timeout', () => {
      req.destroy();
      resolve({
        name: 'Backend Server',
        passed: false,
        message: `Backend server timeout at ${backendUrl}`,
        required: false,
      });
    });

    req.end();
  });
}

// Main check function
async function runChecks() {
  console.log('\n🔍 Checking E2E Test Prerequisites...\n');

  checks.push(await checkSupabase());
  checks.push(await checkTestUsers());
  checks.push(await checkRedis());
  checks.push(await checkBackendServer());

  console.log('\n📊 Results:\n');
  
  let allRequiredPassed = true;
  let hasWarnings = false;

  for (const check of checks) {
    const icon = check.passed ? '✓' : (check.required ? '✗' : '⚠');
    const status = check.passed ? 'PASS' : (check.required ? 'FAIL' : 'WARN');
    console.log(`${icon} ${check.name}: ${status}`);
    console.log(`   ${check.message}\n`);

    if (!check.passed && check.required) {
      allRequiredPassed = false;
    }
    if (!check.passed && !check.required) {
      hasWarnings = true;
    }
  }

  console.log('\n' + '='.repeat(50) + '\n');

  if (allRequiredPassed && !hasWarnings) {
    console.log('✅ All prerequisites met! Ready to run E2E tests.\n');
    process.exit(0);
  } else if (allRequiredPassed && hasWarnings) {
    console.log('⚠️  Required prerequisites met, but some optional services are missing.');
    console.log('   Tests requiring Redis or Backend Server will fail.\n');
    process.exit(0);
  } else {
    console.log('❌ Required prerequisites are missing!');
    console.log('   Please fix the issues above before running E2E tests.\n');
    process.exit(1);
  }
}

runChecks().catch((error) => {
  console.error('Error running checks:', error);
  process.exit(1);
});
