#!/usr/bin/env node
/**
 * Apply All Migrations via Supabase Management API
 * This script applies all migration files to the Supabase database
 */

import { readdir, readFile } from 'fs/promises';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const MIGRATIONS_DIR = join(__dirname, '..', 'supabase', 'migrations');

async function getMigrationFiles() {
  const files = await readdir(MIGRATIONS_DIR);
  return files
    .filter(file => file.endsWith('.sql'))
    .sort()
    .map(file => ({
      name: file,
      path: join(MIGRATIONS_DIR, file),
    }));
}

async function applyMigrationViaAPI(projectId, accessToken, migrationName, migrationSQL) {
  const url = `https://api.supabase.com/v1/projects/${projectId}/database/migrations`;

  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        name: migrationName,
        sql: migrationSQL,
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      if (response.status === 409 || errorText.includes('already exists') || errorText.includes('duplicate')) {
        return { success: true, alreadyApplied: true };
      }
      throw new Error(`API error ${response.status}: ${errorText}`);
    }

    return { success: true, alreadyApplied: false };
  } catch (error) {
    throw error;
  }
}

async function main() {
  const projectId = process.env.SUPABASE_PROJECT_ID || 'goyccjlekcczyyjipcqx';
  const accessToken = process.env.SUPABASE_ACCESS_TOKEN;

  if (!accessToken) {
    console.error('❌ Error: SUPABASE_ACCESS_TOKEN is required');
    console.error('\nTo get your access token:');
    console.error('1. Go to https://supabase.com/dashboard');
    console.error('2. Navigate to Settings → API');
    console.error('3. Copy your "Access Token" (not anon key)');
    console.error('4. Set it: export SUPABASE_ACCESS_TOKEN="your-token"');
    console.error('\nThen run: node scripts/apply-all-migrations-via-api.js\n');
    process.exit(1);
  }

  console.log('🚀 Starting migration application via Supabase Management API...\n');
  console.log(`📦 Project ID: ${projectId}`);
  console.log(`📁 Migrations directory: ${MIGRATIONS_DIR}\n`);

  const migrations = await getMigrationFiles();
  if (migrations.length === 0) {
    console.log('ℹ️  No migration files found');
    return;
  }

  console.log(`📋 Found ${migrations.length} migration file(s):\n`);
  migrations.forEach((m, i) => console.log(`   ${i + 1}. ${m.name}`));
  console.log('');

  let successCount = 0;
  let alreadyAppliedCount = 0;
  let errorCount = 0;
  const errors = [];

  for (const migration of migrations) {
    try {
      console.log(`🔄 Applying: ${migration.name}...`);
      const content = await readFile(migration.path, 'utf-8');

      const result = await applyMigrationViaAPI(projectId, accessToken, migration.name, content);

      if (result.alreadyApplied) {
        console.log(`   ✅ Already applied: ${migration.name}`);
        alreadyAppliedCount++;
      } else {
        console.log(`   ✅ Success: ${migration.name}`);
        successCount++;
      }
    } catch (error) {
      console.error(`   ❌ Failed: ${migration.name}`);
      console.error(`      Error: ${error.message}`);
      errorCount++;
      errors.push({ migration: migration.name, error: error.message });
    }
  }

  console.log('\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  console.log('📊 MIGRATION SUMMARY');
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');
  console.log(`✅ Successfully applied: ${successCount}`);
  console.log(`ℹ️  Already applied: ${alreadyAppliedCount}`);
  console.log(`❌ Failed: ${errorCount}`);

  if (errors.length > 0) {
    console.log('\n❌ Errors:');
    errors.forEach(({ migration, error }) => {
      console.log(`   - ${migration}: ${error}`);
    });
  }

  if (errorCount === 0) {
    console.log('\n🎉 All migrations applied successfully!');
  } else {
    console.log('\n⚠️  Some migrations failed. Please review the errors above.');
    process.exit(1);
  }
}

main().catch(console.error);

