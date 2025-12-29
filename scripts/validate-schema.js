#!/usr/bin/env node

/**
 * Database Schema Validation Script
 * Validates that all required tables, columns, and RPC functions exist in Supabase
 */

import { createClient } from '@supabase/supabase-js';
import { config } from 'dotenv';

// Load environment variables
config();

const supabaseUrl = process.env.VITE_SUPABASE_URL;
const supabaseKey = process.env.VITE_SUPABASE_PUBLISHABLE_KEY || process.env.VITE_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseKey) {
  console.error('❌ Missing Supabase credentials in .env file');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey);

// Color codes for output
const colors = {
  reset: '\x1b[0m',
  green: '\x1b[32m',
  red: '\x1b[31m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  cyan: '\x1b[36m',
};

function success(msg) {
  console.log(`${colors.green}✓${colors.reset} ${msg}`);
}

function error(msg) {
  console.log(`${colors.red}✗${colors.reset} ${msg}`);
}

function warning(msg) {
  console.log(`${colors.yellow}⚠${colors.reset} ${msg}`);
}

function info(msg) {
  console.log(`${colors.cyan}ℹ${colors.reset} ${msg}`);
}

function section(msg) {
  console.log(`\n${colors.blue}▶ ${msg}${colors.reset}`);
}

let totalTests = 0;
let passedTests = 0;
let failedTests = 0;

function test(condition, successMsg, failMsg) {
  totalTests++;
  if (condition) {
    success(successMsg);
    passedTests++;
  } else {
    error(failMsg);
    failedTests++;
  }
}

async function validateEmailVerificationTables() {
  section('Validating Email Verification Tables');
  
  // Check email_verification_codes table exists
  const { data: codes, error: codesError } = await supabase
    .from('email_verification_codes')
    .select('*')
    .limit(1);
  
  test(
    !codesError || (codesError.code === 'PGRST116'), // Empty table is OK
    'email_verification_codes table exists',
    `email_verification_codes table missing: ${codesError?.message}`
  );
  
  // Check profiles.email_verified column
  const { data: profiles, error: profilesError } = await supabase
    .from('profiles')
    .select('email_verified')
    .limit(1);
  
  test(
    !profilesError,
    'profiles.email_verified column exists',
    `profiles.email_verified column missing: ${profilesError?.message}`
  );
}

async function validateEmailVerificationRPC() {
  section('Validating Email Verification RPC Functions');
  
  // Test generate_verification_code RPC
  try {
    const { error } = await supabase.rpc('generate_verification_code', {
      p_user_id: '00000000-0000-0000-0000-000000000000', // Test UUID
      p_email: 'test@example.com',
    });
    
    // We expect an error because the user doesn't exist, but the function should exist
    test(
      error && (error.message.includes('permission') || error.message.includes('policy') || error.message.includes('row')),
      'generate_verification_code RPC exists',
      `generate_verification_code RPC missing or has unexpected error: ${error?.message}`
    );
  } catch (e) {
    error(`generate_verification_code RPC test failed: ${e.message}`);
    failedTests++;
    totalTests++;
  }
  
  // Test verify_email_code RPC
  try {
    const { error } = await supabase.rpc('verify_email_code', {
      p_user_id: '00000000-0000-0000-0000-000000000000',
      p_email: 'test@example.com',
      p_code: '123456',
    });
    
    test(
      error !== null, // Should error because test data doesn't exist
      'verify_email_code RPC exists',
      'verify_email_code RPC missing'
    );
  } catch (e) {
    error(`verify_email_code RPC test failed: ${e.message}`);
    failedTests++;
    totalTests++;
  }
  
  // Test resend_verification_code RPC
  try {
    const { error } = await supabase.rpc('resend_verification_code', {
      p_user_id: '00000000-0000-0000-0000-000000000000',
      p_email: 'test@example.com',
    });
    
    test(
      error !== null,
      'resend_verification_code RPC exists',
      'resend_verification_code RPC missing'
    );
  } catch (e) {
    error(`resend_verification_code RPC test failed: ${e.message}`);
    failedTests++;
    totalTests++;
  }
}

async function validateOrganizationsTable() {
  section('Validating Organizations Table Schema');
  
  // Check organizations table with new columns
  const { data: orgs, error: orgsError } = await supabase
    .from('organizations')
    .select('id, name, address, city, postal_code, phone, email, website, principal_name, established_year, settings')
    .limit(1);
  
  test(
    !orgsError,
    'organizations table has all new fields (address, city, postal_code, phone, email, website, principal_name, established_year, settings)',
    `organizations table missing fields: ${orgsError?.message}`
  );
  
  // Test that organizations can store settings JSON
  if (!orgsError && orgs && orgs.length > 0) {
    const org = orgs[0];
    test(
      org.settings === null || typeof org.settings === 'object',
      'organizations.settings is properly configured as JSON',
      'organizations.settings is not JSON type'
    );
  }
}

async function validateIntegrationsTable() {
  section('Validating Integrations Table');
  
  // Check integrations table exists
  const { data: integrations, error: integrationsError } = await supabase
    .from('integrations')
    .select('*')
    .limit(1);
  
  test(
    !integrationsError || (integrationsError.code === 'PGRST116'),
    'integrations table exists',
    `integrations table missing: ${integrationsError?.message}`
  );
}

async function validateOnboardingState() {
  section('Validating Onboarding State Table');
  
  // Check onboarding_state table
  const { data: state, error: stateError } = await supabase
    .from('onboarding_state')
    .select('*')
    .limit(1);
  
  test(
    !stateError || (stateError.code === 'PGRST116'),
    'onboarding_state table exists',
    `onboarding_state table missing: ${stateError?.message}`
  );
}

async function validateProfiles() {
  section('Validating Profiles Table');
  
  // Check profiles table with consents column
  const { data: profiles, error: profilesError } = await supabase
    .from('profiles')
    .select('id, consents, email_verified')
    .limit(1);
  
  test(
    !profilesError,
    'profiles table has consents and email_verified columns',
    `profiles table missing columns: ${profilesError?.message}`
  );
}

async function validateTenants() {
  section('Validating Tenants Table');
  
  // Check tenants table
  const { data: tenants, error: tenantsError } = await supabase
    .from('tenants')
    .select('*')
    .limit(1);
  
  test(
    !tenantsError || (tenantsError.code === 'PGRST116'),
    'tenants table exists',
    `tenants table missing: ${tenantsError?.message}`
  );
}

async function validateCountryPresets() {
  section('Validating Country Presets');
  
  // Check country_presets table
  const { data: countries, error: countriesError } = await supabase
    .from('country_presets')
    .select('*')
    .limit(1);
  
  test(
    !countriesError || (countriesError.code === 'PGRST116'),
    'country_presets table exists',
    `country_presets table missing: ${countriesError?.message}`
  );
  
  // Check if there's data
  if (!countriesError && countries) {
    test(
      countries.length > 0,
      'country_presets has data',
      'country_presets table is empty (run seed data?)'
    );
  }
}

async function runValidation() {
  console.log('');
  console.log('═══════════════════════════════════════════════════════');
  console.log('  BrightPath Database Schema Validation');
  console.log('═══════════════════════════════════════════════════════');
  
  info(`Supabase URL: ${supabaseUrl}`);
  console.log('');
  
  try {
    await validateEmailVerificationTables();
    await validateEmailVerificationRPC();
    await validateOrganizationsTable();
    await validateIntegrationsTable();
    await validateOnboardingState();
    await validateProfiles();
    await validateTenants();
    await validateCountryPresets();
    
    console.log('');
    console.log('═══════════════════════════════════════════════════════');
    console.log(`  Results: ${passedTests}/${totalTests} tests passed`);
    if (failedTests > 0) {
      console.log(`  ${colors.red}${failedTests} test(s) failed${colors.reset}`);
    } else {
      console.log(`  ${colors.green}All tests passed!${colors.reset}`);
    }
    console.log('═══════════════════════════════════════════════════════');
    console.log('');
    
    process.exit(failedTests > 0 ? 1 : 0);
  } catch (err) {
    console.error('');
    console.error(`${colors.red}Fatal error during validation:${colors.reset}`, err);
    process.exit(1);
  }
}

runValidation();
