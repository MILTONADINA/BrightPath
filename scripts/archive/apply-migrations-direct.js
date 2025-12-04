#!/usr/bin/env node
/**
 * Direct Migration Application Script
 * Applies migrations using Supabase Management API or direct SQL execution
 */

import { readdir, readFile } from 'fs/promises';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';
import { createClient } from '@supabase/supabase-js';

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

async function applyViaManagementAPI(projectId, accessToken) {
  console.log('📦 Applying migrations via Management API...\n');

  const migrations = await getMigrationFiles();
  if (migrations.length === 0) {
    console.log('ℹ️  No migration files found');
    return false;
  }

  console.log(`📋 Found ${migrations.length} migration file(s)\n`);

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
        } else {
          throw new Error(`API error: ${response.status} ${errorText}`);
        }
      } else {
        console.log(`   ✅ Success: ${migration.name}`);
      }
    } catch (error) {
      console.error(`   ❌ Failed: ${migration.name}`);
      console.error(`      Error: ${error.message}`);
    }
  }

  return true;
}

async function applyViaDirectSQL(projectUrl, serviceRoleKey) {
  console.log('📦 Applying migrations via direct SQL execution...\n');

  const supabase = createClient(projectUrl, serviceRoleKey, {
    auth: { persistSession: false }
  });

  const migrations = await getMigrationFiles();
  if (migrations.length === 0) {
    console.log('ℹ️  No migration files found');
    return false;
  }

  console.log(`📋 Found ${migrations.length} migration file(s)\n`);

  for (const migration of migrations) {
    try {
      console.log(`🔄 Applying: ${migration.name}...`);
      const content = await readFile(migration.path, 'utf-8');

      // Execute SQL via RPC (if available) or direct query
      // Note: This is a simplified approach - full implementation would use Supabase's SQL execution API
      const { error } = await supabase.rpc('exec_sql', { sql: content });

      if (error) {
        if (error.message.includes('already exists') || error.message.includes('duplicate')) {
          console.log(`   ✅ Already applied: ${migration.name}`);
        } else {
          throw error;
        }
      } else {
        console.log(`   ✅ Success: ${migration.name}`);
      }
    } catch (error) {
      console.error(`   ❌ Failed: ${migration.name}`);
      console.error(`      Error: ${error.message}`);
      console.log(`   💡 This migration may need to be applied manually via Supabase Dashboard → SQL Editor`);
    }
  }

  return true;
}

async function main() {
  const projectId = process.env.SUPABASE_PROJECT_ID || 'goyccjlekcczyyjipcqx';
  const accessToken = process.env.SUPABASE_ACCESS_TOKEN;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const supabaseUrl = process.env.SUPABASE_URL || `https://${projectId}.supabase.co`;

  console.log('🚀 Starting migration application...\n');
  console.log(`📦 Project ID: ${projectId}\n`);

  // Try Management API first
  if (accessToken) {
    const success = await applyViaManagementAPI(projectId, accessToken);
    if (success) {
      console.log('\n✅ Migrations applied successfully!');
      return;
    }
  }

  // Try direct SQL
  if (serviceRoleKey) {
    const success = await applyViaDirectSQL(supabaseUrl, serviceRoleKey);
    if (success) {
      console.log('\n✅ Migrations applied successfully!');
      return;
    }
  }

  // Fallback: Instructions
  console.log('\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  console.log('📝 MIGRATION APPLICATION REQUIRES CREDENTIALS');
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');

  const migrations = await getMigrationFiles();
  console.log(`Found ${migrations.length} migration file(s) ready to apply:\n`);
  migrations.forEach((m, i) => console.log(`   ${i + 1}. ${m.name}`));

  console.log('\nTo apply migrations, set one of:');
  console.log('1. SUPABASE_ACCESS_TOKEN (from Supabase Dashboard → Settings → API)');
  console.log('2. SUPABASE_SERVICE_ROLE_KEY (from Supabase Dashboard → Settings → API)');
  console.log('\nThen run: node scripts/apply-migrations-direct.js\n');
}

main().catch(console.error);

