/**
 * Quick verification script to test Playwright configuration
 * Verifies that environment variables are loaded correctly
 */

import { config } from 'dotenv';
import { existsSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

// Get project root
const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const projectRoot = join(__dirname, '..');

// Load environment variables (same logic as playwright.config.ts)
const envLocalPath = join(projectRoot, '.env.local');
const envPath = join(projectRoot, '.env');

let loadedFrom = 'none';
if (existsSync(envLocalPath)) {
  config({ path: envLocalPath });
  loadedFrom = '.env.local';
} else if (existsSync(envPath)) {
  config({ path: envPath });
  loadedFrom = '.env';
} else {
  config();
}

// Check configuration
const SUPABASE_URL = process.env.VITE_SUPABASE_URL;
const SUPABASE_KEY = process.env.VITE_SUPABASE_PUBLISHABLE_KEY || process.env.VITE_SUPABASE_ANON_KEY;

console.log('\n=== Playwright Configuration Verification ===\n');
console.log(`Environment loaded from: ${loadedFrom}`);
console.log(`VITE_SUPABASE_URL: ${SUPABASE_URL || 'NOT SET'}`);
console.log(`VITE_SUPABASE_PUBLISHABLE_KEY: ${SUPABASE_KEY ? SUPABASE_KEY.substring(0, 20) + '...' : 'NOT SET'}`);
console.log(`VITE_SUPABASE_PROJECT_ID: ${process.env.VITE_SUPABASE_PROJECT_ID || 'NOT SET'}`);

if (!SUPABASE_URL || !SUPABASE_KEY) {
  console.log('\n❌ Configuration incomplete!');
  process.exit(1);
}

// Verify URL format
if (SUPABASE_URL.includes('test.supabase.co')) {
  console.log('\n⚠️  WARNING: Using test URL - tests may fail!');
  console.log('   Expected: http://127.0.0.1:54321 (local Supabase)');
  process.exit(1);
}

if (SUPABASE_URL === 'http://127.0.0.1:54321' || SUPABASE_URL.startsWith('http://127.0.0.1')) {
  console.log('\n✅ Configuration looks correct!');
  console.log('   Using local Supabase instance');
} else {
  console.log('\n✅ Configuration loaded');
  console.log(`   Using Supabase URL: ${SUPABASE_URL}`);
}

console.log('\n=== Verification Complete ===\n');
process.exit(0);

