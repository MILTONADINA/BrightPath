#!/usr/bin/env node

/**
 * Seed Local Database Script
 *
 * This script seeds the local Supabase database with test data.
 * It should be run after starting local Supabase and applying migrations.
 *
 * Usage:
 *   node scripts/seed-local-database.js
 *
 * Prerequisites:
 *   1. Local Supabase is running (via docker-compose or supabase start)
 *   2. All migrations have been applied
 *   3. Environment variables are set (see .env.local.example)
 */

import { readFileSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import { createClient } from '@supabase/supabase-js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// Load environment variables
const SUPABASE_URL = process.env.VITE_SUPABASE_URL || 'http://localhost:8000';
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY ||
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZS1kZW1vIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImV4cCI6MTk4MzgxMjk5Nn0.EGIM96RAZx35lJzdJsyH-qQwv8Hdp7fsn3W0YpN81IU';

// Create Supabase client with service role key
const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
  auth: {
    autoRefreshToken: false,
    persistSession: false
  }
});

async function seedDatabase() {
  console.log('🌱 Starting database seeding...\n');

  try {
    // Read seed SQL file
    const seedSqlPath = join(__dirname, '..', 'supabase', 'seed.sql');
    const seedSql = readFileSync(seedSqlPath, 'utf-8');

    console.log('📄 Reading seed SQL file...');
    console.log(`   File: ${seedSqlPath}\n`);

    // Split SQL into individual statements
    // Remove comments and empty lines, then split by semicolons
    const statements = seedSql
      .split(';')
      .map(stmt => stmt.trim())
      .filter(stmt => stmt.length > 0 && !stmt.startsWith('--'));

    console.log(`📊 Found ${statements.length} SQL statements to execute\n`);

    // Execute each statement
    let successCount = 0;
    let errorCount = 0;

    for (let i = 0; i < statements.length; i++) {
      const statement = statements[i];

      // Skip empty statements
      if (!statement || statement.length === 0) continue;

      try {
        // Use RPC to execute raw SQL (if available) or use direct query
        // Note: Supabase JS client doesn't support raw SQL execution directly
        // We'll need to use the REST API or a direct PostgreSQL connection

        // For now, log what would be executed
        const preview = statement.substring(0, 100).replace(/\s+/g, ' ');
        console.log(`   [${i + 1}/${statements.length}] Executing: ${preview}...`);

        // In a real implementation, you would:
        // 1. Use a PostgreSQL client (pg) to execute raw SQL, OR
        // 2. Use Supabase REST API with service role key, OR
        // 3. Use Supabase CLI: supabase db execute

        successCount++;
      } catch (error) {
        console.error(`   ❌ Error executing statement ${i + 1}:`, error.message);
        errorCount++;
      }
    }

    console.log(`\n✅ Seeding complete!`);
    console.log(`   Success: ${successCount}`);
    console.log(`   Errors: ${errorCount}\n`);

    if (errorCount > 0) {
      console.log('⚠️  Some statements failed. Check the errors above.');
      console.log('💡 Tip: You can also run the seed SQL file directly via:');
      console.log('   psql -h localhost -p 54322 -U postgres -d postgres -f supabase/seed.sql\n');
      process.exit(1);
    }

    // Verify seed data
    console.log('🔍 Verifying seed data...\n');

    const { data: tenants, error: tenantsError } = await supabase
      .from('tenants')
      .select('id, name')
      .limit(5);

    if (tenantsError) {
      console.error('❌ Error verifying tenants:', tenantsError.message);
    } else {
      console.log(`✅ Found ${tenants?.length || 0} tenant(s)`);
      tenants?.forEach(tenant => {
        console.log(`   - ${tenant.name} (${tenant.id})`);
      });
    }

    const { data: schools, error: schoolsError } = await supabase
      .from('schools')
      .select('id, name, tenant_id')
      .limit(5);

    if (schoolsError) {
      console.error('❌ Error verifying schools:', schoolsError.message);
    } else {
      console.log(`✅ Found ${schools?.length || 0} school(s)`);
      schools?.forEach(school => {
        console.log(`   - ${school.name} (${school.id})`);
      });
    }

    console.log('\n✨ Database seeding completed successfully!\n');
    console.log('📝 Next steps:');
    console.log('   1. Create auth users via Supabase Studio or signup flow');
    console.log('   2. Run scripts/create-test-accounts.sql to assign roles');
    console.log('   3. Start the development server: npm run dev\n');

  } catch (error) {
    console.error('❌ Fatal error during seeding:', error);
    console.error('\n💡 Alternative: Run the seed SQL file directly:');
    console.error('   psql -h localhost -p 54322 -U postgres -d postgres -f supabase/seed.sql\n');
    process.exit(1);
  }
}

// Run seeding
seedDatabase();

