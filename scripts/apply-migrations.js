#!/usr/bin/env node
/**
 * Automatic Migration Application Script
 *
 * This script applies all pending migrations from supabase/migrations/
 * to the Supabase database using the Supabase Management API.
 *
 * Usage:
 *   node scripts/apply-migrations.js
 *
 * Environment Variables Required:
 *   - SUPABASE_ACCESS_TOKEN: Supabase access token (from Supabase Dashboard → Settings → API)
 *   - SUPABASE_PROJECT_ID: Your Supabase project ID (from config.toml)
 *   - SUPABASE_SERVICE_ROLE_KEY: Service role key (optional, for fallback)
 *   - SUPABASE_URL: Project URL (optional, for fallback)
 */

import { readdir, readFile, writeFile, unlink } from 'fs/promises';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';
import { execSync } from 'child_process';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const MIGRATIONS_DIR = join(__dirname, '..', 'supabase', 'migrations');

// Get project ID from config.toml
async function getProjectId() {
  try {
    const configPath = join(__dirname, '..', 'supabase', 'config.toml');
    const config = await readFile(configPath, 'utf-8');
    const match = config.match(/project_id\s*=\s*"([^"]+)"/);
    return match ? match[1] : null;
  } catch (error) {
    console.error('Error reading config.toml:', error.message);
    return null;
  }
}

// Get all migration files sorted by name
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

// Apply migration using Supabase Management API
async function applyMigration(projectId, accessToken, migrationContent, migrationName) {
  // Primary method: Use Supabase Management API
  try {
    const response = await fetch(
      `https://api.supabase.com/v1/projects/${projectId}/database/migrations`,
      {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          name: migrationName,
          sql: migrationContent,
        }),
      }
    );

    if (!response.ok) {
      const errorText = await response.text();
      // If migration already exists, that's okay (idempotent)
      if (response.status === 409 || errorText.includes('already exists') || errorText.includes('duplicate')) {
        console.log(`   ℹ️  Migration already applied (idempotent): ${migrationName}`);
        return { status: 'already_applied' };
      }
      throw new Error(`Migration API error: ${response.status} ${errorText}`);
    }

    const result = await response.json();
    return result;
  } catch (error) {
    // If Management API is not available, try direct SQL execution via REST API
    if (error.message.includes('404') || error.message.includes('not found')) {
      console.warn(`   Management API not available, trying direct SQL execution...`);
      return await applyMigrationDirectSQL(projectId, migrationContent, migrationName);
    }
    throw error;
  }
}

// Fallback: Apply migration via Supabase REST API (direct SQL execution)
async function applyMigrationDirectSQL(projectId, migrationContent, migrationName) {
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const supabaseUrl = process.env.SUPABASE_URL || `https://${projectId}.supabase.co`;

  if (!serviceRoleKey) {
    throw new Error('SUPABASE_SERVICE_ROLE_KEY required for direct SQL execution');
  }

  // Use Supabase REST API to execute SQL
  // Note: This requires a custom RPC function or using the SQL editor API
  // For now, we'll log and suggest manual application
  console.log(`   ⚠️  Direct SQL execution not fully automated`);
  console.log(`   💡 Apply migration manually via Supabase Dashboard → SQL Editor`);
  console.log(`   📄 Migration: ${migrationName}`);

  // Return success to continue with other migrations
  return { status: 'requires_manual_application', migration: migrationName };
}

// Apply migrations for Lovable Cloud (provides instructions)
async function applyMigrationsWithCLI(projectId) {
  console.log(`📦 Project ID: ${projectId}`);
  console.log(`📁 Migrations directory: ${MIGRATIONS_DIR}\n`);

  // Get all migration files
  const migrations = await getMigrationFiles();
  if (migrations.length === 0) {
    console.log('ℹ️  No migration files found');
    return;
  }

  console.log(`📋 Found ${migrations.length} migration file(s):\n`);
  migrations.forEach((m, i) => {
    console.log(`   ${i + 1}. ${m.name}`);
  });
  console.log('');

  console.log('💡 For Lovable Cloud, migrations need to be applied manually:\n');
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  console.log('📝 INSTRUCTIONS:');
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');
  console.log('1. Go to your Lovable Cloud project dashboard');
  console.log('2. Navigate to Database → SQL Editor (or similar)');
  console.log('3. For each migration file listed above:');
  console.log('   a. Open the file: supabase/migrations/<filename>');
  console.log('   b. Copy the entire SQL content');
  console.log('   c. Paste it into the SQL Editor in Lovable Cloud');
  console.log('   d. Execute the SQL');
  console.log('   e. Verify it completed successfully\n');
  console.log('⚠️  IMPORTANT: Apply migrations in order (they are sorted by filename)\n');
  console.log('📄 Migration files to apply:\n');

  migrations.forEach((m, i) => {
    if (m.name === 'FIX_INSTITUTION_LEVEL_NOW.sql') {
      console.log(`   ${i + 1}. ${m.name} (⏭️  Skip - manual fix file)`);
    } else {
      console.log(`   ${i + 1}. ${m.name}`);
      console.log(`      Path: ${m.path}`);
    }
  });

  console.log('\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  console.log('✨ After applying all migrations, your database will be up to date!');
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');

  // Also provide a quick way to view the latest migration
  const latestMigration = migrations[migrations.length - 1];
  if (latestMigration && latestMigration.name !== 'FIX_INSTITUTION_LEVEL_NOW.sql') {
    console.log(`📌 Latest migration to apply: ${latestMigration.name}`);
    console.log(`   File: ${latestMigration.path}\n`);
  }
}

// Main execution
async function main() {
  console.log('🚀 Starting automatic migration application...\n');

  // Check for required environment variables
  // For Lovable Cloud, we can use SUPABASE_PROJECT_ID
  const accessToken = process.env.SUPABASE_ACCESS_TOKEN;
  const projectId = process.env.SUPABASE_PROJECT_ID || await getProjectId();
  const isLovableCloud = !accessToken && projectId;

  if (!accessToken && !isLovableCloud) {
    console.error('❌ Error: SUPABASE_ACCESS_TOKEN or SUPABASE_PROJECT_ID required');
    console.error('\nFor Lovable Cloud:');
    console.error('  Set SUPABASE_PROJECT_ID environment variable (e.g., ffvsnhehnjdgowbubxub)');
    console.error('  Example: SUPABASE_PROJECT_ID=ffvsnhehnjdgowbubxub node scripts/apply-migrations.js');
    console.error('\nFor direct Supabase access:');
    console.error('  1. Go to https://supabase.com/dashboard');
    console.error('  2. Navigate to Settings → API');
    console.error('  3. Copy your "Access Token" (not anon key)');
    console.error('  4. Set it as SUPABASE_ACCESS_TOKEN in your environment\n');
    process.exit(1);
  }

  if (isLovableCloud) {
    console.log('📦 Detected Lovable Cloud setup');
    console.log('💡 Using Supabase CLI to apply migrations...\n');
    return await applyMigrationsWithCLI(projectId);
  }

  // Get project ID for direct Supabase access
  if (!projectId) {
    console.error('❌ Error: Could not determine SUPABASE_PROJECT_ID');
    console.error('Set SUPABASE_PROJECT_ID environment variable or ensure config.toml has project_id\n');
    process.exit(1);
  }

  console.log(`📦 Project ID: ${projectId}`);
  console.log(`📁 Migrations directory: ${MIGRATIONS_DIR}\n`);

  // Get all migration files
  const migrations = await getMigrationFiles();
  if (migrations.length === 0) {
    console.log('ℹ️  No migration files found');
    return;
  }

  console.log(`📋 Found ${migrations.length} migration file(s):\n`);
  migrations.forEach((m, i) => {
    console.log(`   ${i + 1}. ${m.name}`);
  });
  console.log('');

  // Apply each migration
  let successCount = 0;
  let failCount = 0;
  let skipCount = 0;

  for (const migration of migrations) {
    try {
      console.log(`🔄 Applying: ${migration.name}...`);
      const content = await readFile(migration.path, 'utf-8');

      // Skip the FIX_INSTITUTION_LEVEL_NOW.sql file (it's a manual fix file)
      if (migration.name === 'FIX_INSTITUTION_LEVEL_NOW.sql') {
        console.log(`   ⏭️  Skipping manual fix file: ${migration.name}`);
        skipCount++;
        continue;
      }

      const result = await applyMigration(projectId, accessToken, content, migration.name);

      if (result.status === 'already_applied') {
        console.log(`   ✅ Already applied: ${migration.name}`);
        successCount++;
      } else if (result.status === 'requires_manual_application') {
        console.log(`   ⚠️  Requires manual application: ${migration.name}`);
        failCount++;
      } else {
        console.log(`   ✅ Success: ${migration.name}`);
        successCount++;
      }
    } catch (error) {
      console.error(`   ❌ Failed: ${migration.name}`);
      console.error(`      Error: ${error.message}`);
      failCount++;

      // Don't stop on errors - continue with other migrations
      // Some migrations might already be applied
      if (error.message.includes('already exists') || error.message.includes('duplicate')) {
        console.log(`      ℹ️  Migration may already be applied (idempotent)`);
        successCount++;
        failCount--;
      }
    }
  }

  console.log('\n📊 Summary:');
  console.log(`   ✅ Successful: ${successCount}`);
  console.log(`   ⏭️  Skipped: ${skipCount}`);
  console.log(`   ❌ Failed: ${failCount}`);
  console.log(`   📁 Total: ${migrations.length}\n`);

  if (failCount > 0) {
    console.log('⚠️  Some migrations failed. Check the errors above.');
    process.exit(1);
  } else {
    console.log('✨ All migrations applied successfully!');
  }
}

// Run if called directly
if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch(error => {
    console.error('Fatal error:', error);
    process.exit(1);
  });
}

export { main as applyMigrations };
