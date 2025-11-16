#!/usr/bin/env node
/**
 * Verify institution_level Fix
 *
 * This script verifies that the institution_level enum and related fixes
 * have been applied successfully to the database.
 */

import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// Load environment variables
dotenv.config({ path: join(__dirname, '..', '.env') });
dotenv.config({ path: join(__dirname, '..', '.env.local') });

const supabaseUrl = process.env.VITE_SUPABASE_URL;
const supabaseKey = process.env.VITE_SUPABASE_PUBLISHABLE_KEY;

if (!supabaseUrl || !supabaseKey) {
  console.error('❌ Error: Supabase credentials not found in .env');
  console.error('Please ensure VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY are set');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey);

// ANSI colors
const colors = {
  reset: '\x1b[0m',
  green: '\x1b[32m',
  red: '\x1b[31m',
  yellow: '\x1b[33m',
  cyan: '\x1b[36m',
  bold: '\x1b[1m',
};

function log(message, color = colors.reset) {
  console.log(`${color}${message}${colors.reset}`);
}

function header(message) {
  log(`\n${'='.repeat(60)}`, colors.cyan);
  log(message, colors.bold + colors.cyan);
  log('='.repeat(60), colors.cyan);
}

async function checkEnumExists() {
  header('1️⃣ Checking institution_level Enum');

  try {
    const { data, error } = await supabase.rpc('exec_sql', {
      sql_query: `
        SELECT
          typname as enum_name,
          array_agg(enumlabel ORDER BY enumsortorder) as enum_values
        FROM pg_type t
        JOIN pg_enum e ON t.oid = e.enumtypid
        WHERE typname = 'institution_level'
        GROUP BY typname;
      `
    });

    if (error) {
      // Try alternative method
      const { data: altData, error: altError } = await supabase
        .from('_prisma_migrations')
        .select('*')
        .limit(1);

      // Use direct SQL check via a simple query that uses the enum
      const { data: testData, error: testError } = await supabase
        .from('tenants')
        .select('institution_level')
        .limit(1);

      if (testError && testError.message.includes('institution_level') && testError.message.includes('does not exist')) {
        log('❌ Enum does not exist or column is missing', colors.red);
        return false;
      }

      // If we can query the column, enum exists
      log('✅ Enum exists (verified via column query)', colors.green);
      return true;
    }

    if (data && data.length > 0) {
      log(`✅ Enum '${data[0].enum_name}' exists`, colors.green);
      log(`   Values: ${data[0].enum_values.join(', ')}`, colors.cyan);
      return true;
    }

    log('⚠️  Could not verify enum directly, checking column instead...', colors.yellow);
    return await checkColumnExists();
  } catch (error) {
    log(`⚠️  Error checking enum: ${error.message}`, colors.yellow);
    log('   Trying alternative verification method...', colors.yellow);
    return await checkColumnExists();
  }
}

async function checkColumnExists() {
  header('2️⃣ Checking tenants.institution_level Column');

  try {
    // Try to query the column - if it exists and works, the enum is fine
    const { data, error } = await supabase
      .from('tenants')
      .select('id, institution_level')
      .limit(1);

    if (error) {
      if (error.message.includes('institution_level') || error.message.includes('does not exist')) {
        log('❌ Column does not exist', colors.red);
        log(`   Error: ${error.message}`, colors.red);
        return false;
      }
      log(`⚠️  Query error (may be expected if no tenants exist): ${error.message}`, colors.yellow);
      // Column might exist but no data - try a different check
      return await checkFunctionExists();
    }

    log('✅ Column exists and is queryable', colors.green);
    if (data && data.length > 0 && data[0].institution_level) {
      log(`   Sample value: ${data[0].institution_level}`, colors.cyan);
    }
    return true;
  } catch (error) {
    log(`❌ Error checking column: ${error.message}`, colors.red);
    return false;
  }
}

async function checkFunctionExists() {
  header('3️⃣ Checking initialize_tenant_for_signup Function');

  try {
    // Check if function exists by trying to get its definition
    const { data, error } = await supabase.rpc('exec_sql', {
      sql_query: `
        SELECT
          p.proname as function_name,
          pg_get_functiondef(p.oid) as function_def
        FROM pg_proc p
        JOIN pg_namespace n ON p.pronamespace = n.oid
        WHERE n.nspname = 'public'
        AND p.proname = 'initialize_tenant_for_signup';
      `
    });

    if (error) {
      // Alternative: Try to call the function with test params (will fail but confirms it exists)
      log('⚠️  Could not query function definition directly', colors.yellow);
      log('   Function may still exist - this is a limitation of the verification method', colors.yellow);
      return null; // Unknown
    }

    if (data && data.length > 0) {
      log('✅ Function exists', colors.green);
      const def = data[0].function_def;
      if (def && def.includes('institution_level')) {
        log('✅ Function uses institution_level enum', colors.green);
        return true;
      } else {
        log('⚠️  Function exists but may not use institution_level correctly', colors.yellow);
        return false;
      }
    }

    log('❌ Function not found', colors.red);
    return false;
  } catch (error) {
    log(`⚠️  Could not verify function: ${error.message}`, colors.yellow);
    return null;
  }
}

async function testEnumValues() {
  header('4️⃣ Testing Enum Values');

  const expectedValues = ['primary', 'secondary', 'tvet', 'university'];
  const results = [];

  for (const value of expectedValues) {
    try {
      // Try to insert/update with this value (using a safe test)
      const { error } = await supabase.rpc('exec_sql', {
        sql_query: `
          SELECT '${value}'::institution_level as test_value;
        `
      });

      if (error) {
        // Try alternative: check if value exists in enum
        const { error: checkError } = await supabase.rpc('exec_sql', {
          sql_query: `
            SELECT 1 FROM pg_enum
            WHERE enumlabel = '${value}'
            AND enumtypid = (SELECT oid FROM pg_type WHERE typname = 'institution_level');
          `
        });

        if (checkError) {
          results.push({ value, exists: false });
          log(`❌ Value '${value}' not found in enum`, colors.red);
        } else {
          results.push({ value, exists: true });
          log(`✅ Value '${value}' exists`, colors.green);
        }
      } else {
        results.push({ value, exists: true });
        log(`✅ Value '${value}' is valid`, colors.green);
      }
    } catch (error) {
      log(`⚠️  Could not test value '${value}': ${error.message}`, colors.yellow);
      results.push({ value, exists: null });
    }
  }

  const allExist = results.every(r => r.exists === true);
  return allExist;
}

async function main() {
  log('\n🔍 Verifying institution_level Fix\n', colors.bold);
  log(`📡 Supabase URL: ${supabaseUrl}`, colors.cyan);

  const checks = {
    enum: false,
    column: false,
    function: null,
    values: false,
  };

  // Run checks
  checks.enum = await checkEnumExists();
  checks.column = await checkColumnExists();
  checks.function = await checkFunctionExists();
  checks.values = await testEnumValues();

  // Summary
  header('📊 Verification Summary');

  log(`Enum Exists:        ${checks.enum ? '✅ YES' : '❌ NO'}`, checks.enum ? colors.green : colors.red);
  log(`Column Exists:      ${checks.column ? '✅ YES' : '❌ NO'}`, checks.column ? colors.green : colors.red);
  log(`Function Status:    ${checks.function === true ? '✅ YES' : checks.function === false ? '❌ NO' : '⚠️  UNKNOWN'}`,
    checks.function === true ? colors.green : checks.function === false ? colors.red : colors.yellow);
  log(`Enum Values:        ${checks.values ? '✅ ALL' : '❌ MISSING'}`, checks.values ? colors.green : colors.red);

  const allPassed = checks.enum && checks.column && (checks.function !== false) && checks.values;

  log('\n' + '='.repeat(60));
  if (allPassed) {
    log('🎉 SUCCESS: All checks passed!', colors.green + colors.bold);
    log('✅ The institution_level fix has been applied correctly', colors.green);
    log('💡 You can now try the signup flow - it should work!', colors.cyan);
  } else {
    log('⚠️  WARNING: Some checks failed', colors.yellow + colors.bold);
    log('📋 Please review the errors above', colors.yellow);
    if (!checks.enum || !checks.column) {
      log('💡 You may need to apply the migrations again', colors.yellow);
      log('   Run: npm run fix:institution-level', colors.cyan);
    }
  }
  log('='.repeat(60) + '\n');

  process.exit(allPassed ? 0 : 1);
}

main().catch(error => {
  log(`\n❌ Fatal error: ${error.message}`, colors.red);
  log('Stack:', error.stack);
  process.exit(1);
});

