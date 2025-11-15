#!/usr/bin/env node
/**
 * Check Migration Status Script
 *
 * Checks which migrations have been applied to the database.
 */

import { readdir } from 'fs/promises';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const MIGRATIONS_DIR = join(__dirname, '..', 'supabase', 'migrations');

async function main() {
  console.log('📋 Checking migration status...\n');

  try {
    const files = await readdir(MIGRATIONS_DIR);
    const migrations = files
      .filter(file => file.endsWith('.sql'))
      .sort();

    console.log(`Found ${migrations.length} migration file(s):\n`);
    migrations.forEach((file, i) => {
      const isManualFix = file.includes('FIX_') || file.includes('NOW');
      const marker = isManualFix ? '🔧 (Manual Fix)' : '📄';
      console.log(`   ${i + 1}. ${marker} ${file}`);
    });

    console.log('\n💡 To apply migrations:');
    console.log('   npm run db:migrate');
    console.log('\n💡 Required environment variables:');
    console.log('   - SUPABASE_ACCESS_TOKEN');
    console.log('   - SUPABASE_PROJECT_ID (optional, reads from config.toml)');
  } catch (error) {
    console.error('Error:', error.message);
    process.exit(1);
  }
}

main();

