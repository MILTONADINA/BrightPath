#!/usr/bin/env node
/**
 * Apply All Migrations Script
 *
 * This script applies all migrations from supabase/migrations/ to the Supabase database.
 * It can work with:
 * 1. Supabase CLI (if linked)
 * 2. Supabase Management API (with access token)
 * 3. Direct SQL execution (with service role key)
 */

import { readdir, readFile } from 'fs/promises';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';
import { execSync } from 'child_process';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const MIGRATIONS_DIR = join(__dirname, '..', 'supabase', 'migrations');

async function getMigrationFiles() {
  try {
    const files = await readdir(MIGRATIONS_DIR);
    return files
      .filter(file => file.endsWith('.sql'))
      .sort()
      .map(file => ({
        name: file,
        path: join(MIGRATIONS_DIR, file),
      }));
  } catch (error) {
    console.error('Error reading migrations directory:', error.message);
    return [];
  }
}

async function applyViaCLI() {
  console.log('📦 Attempting to apply migrations via Supabase CLI...\n');

  try {
    // Check if linked
    execSync('supabase status', { stdio: 'ignore' });
    console.log('✅ Supabase project is linked\n');

    // Apply migrations
    console.log('🔄 Applying migrations...\n');
    execSync('supabase db push', { stdio: 'inherit' });
    console.log('\n✅ Migrations applied successfully via CLI!');
    return true;
  } catch (error) {
    console.log('⚠️  CLI method not available (project may not be linked)\n');
    return false;
  }
}

async function applyViaManagementAPI(projectId, accessToken) {
  console.log('📦 Attempting to apply migrations via Management API...\n');

  const migrations = await getMigrationFiles();
  if (migrations.length === 0) {
    console.log('ℹ️  No migration files found');
    return false;
  }

  console.log(`📋 Found ${migrations.length} migration file(s)\n`);

  let successCount = 0;
  let failCount = 0;

  for (const migration of migrations) {
    try {
      console.log(`🔄 Applying: ${migration.name}...`);
      const content = await readFile(migration.path, 'utf-8');

      const response = await fetch(
        `https://api.supabase.com/v1/projects/${projectId}/database/migrations`,
        {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${accessToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            name: migration.name,
            sql: content,
          }),
        }
      );

      if (!response.ok) {
        const errorText = await response.text();
        if (response.status === 409 || errorText.includes('already exists')) {
          console.log(`   ✅ Already applied: ${migration.name}`);
          successCount++;
        } else {
          throw new Error(`API error: ${response.status} ${errorText}`);
        }
      } else {
        console.log(`   ✅ Success: ${migration.name}`);
        successCount++;
      }
    } catch (error) {
      console.error(`   ❌ Failed: ${migration.name}`);
      console.error(`      Error: ${error.message}`);
      failCount++;
    }
  }

  console.log('\n📊 Summary:');
  console.log(`   ✅ Successful: ${successCount}`);
  console.log(`   ❌ Failed: ${failCount}`);
  console.log(`   📁 Total: ${migrations.length}\n`);

  return failCount === 0;
}

async function main() {
  console.log('🚀 Starting migration application...\n');

  // Try CLI first
  const cliSuccess = await applyViaCLI();
  if (cliSuccess) {
    return;
  }

  // Try Management API
  const projectId = process.env.SUPABASE_PROJECT_ID || 'goyccjlekcczyyjipcqx';
  const accessToken = process.env.SUPABASE_ACCESS_TOKEN;

  if (accessToken) {
    const apiSuccess = await applyViaManagementAPI(projectId, accessToken);
    if (apiSuccess) {
      return;
    }
  }

  // Fallback: Provide instructions
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  console.log('📝 MANUAL APPLICATION REQUIRED');
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');

  const migrations = await getMigrationFiles();
  console.log(`Found ${migrations.length} migration file(s) to apply:\n`);

  migrations.forEach((m, i) => {
    console.log(`   ${i + 1}. ${m.name}`);
  });

  console.log('\nTo apply migrations:');
  console.log('1. Link Supabase project: supabase link --project-ref goyccjlekcczyyjipcqx');
  console.log('2. Apply migrations: supabase db push');
  console.log('\nOR');
  console.log('1. Set SUPABASE_ACCESS_TOKEN environment variable');
  console.log('2. Run this script again');
  console.log('\nOR');
  console.log('1. Go to Supabase Dashboard → SQL Editor');
  console.log('2. Copy and paste each migration file in order');
  console.log('3. Execute each migration\n');
}

main().catch(error => {
  console.error('Fatal error:', error);
  process.exit(1);
});

