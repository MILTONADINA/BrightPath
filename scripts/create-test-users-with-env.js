/**
 * Wrapper script to create test users with environment variables from .env.local
 */

import { readFileSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import { execSync } from 'child_process';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const projectRoot = join(__dirname, '..');

// Load .env.local if it exists
const envLocalPath = join(projectRoot, '.env.local');
let envVars = {};

try {
  const envContent = readFileSync(envLocalPath, 'utf-8');
  envContent.split('\n').forEach(line => {
    const trimmed = line.trim();
    if (trimmed && !trimmed.startsWith('#')) {
      const [key, ...valueParts] = trimmed.split('=');
      if (key && valueParts.length > 0) {
        const value = valueParts.join('=').trim();
        envVars[key.trim()] = value;
      }
    }
  });
  console.log('✅ Loaded environment variables from .env.local\n');
} catch (error) {
  console.log('⚠️  .env.local not found, using environment variables\n');
}

// Set environment variables
Object.entries(envVars).forEach(([key, value]) => {
  process.env[key] = value;
});

// Verify required variables
const SUPABASE_URL = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL;
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
  console.error('❌ Missing required environment variables:');
  if (!SUPABASE_URL) console.error('   - VITE_SUPABASE_URL or SUPABASE_URL');
  if (!SUPABASE_SERVICE_ROLE_KEY) console.error('   - SUPABASE_SERVICE_ROLE_KEY');
  console.error('\nPlease create .env.local with these variables or set them in your environment.');
  console.error('\nTo get credentials, run: supabase status');
  process.exit(1);
}

console.log('Environment variables:');
console.log(`  VITE_SUPABASE_URL: ${SUPABASE_URL}`);
console.log(`  SUPABASE_SERVICE_ROLE_KEY: ${SUPABASE_SERVICE_ROLE_KEY.substring(0, 20)}...\n`);

// Run the actual script using tsx
console.log('🚀 Creating test users...\n');
try {
  execSync('npx tsx scripts/create-test-users.ts', {
    stdio: 'inherit',
    env: { ...process.env },
    cwd: projectRoot
  });
} catch (error) {
  console.error('\n❌ Failed to create test users');
  process.exit(1);
}

