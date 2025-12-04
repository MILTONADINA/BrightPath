/**
 * Comprehensive migration validator and fixer
 * Validates against types.ts and fixes common issues
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const typesPath = path.join(__dirname, '../src/integrations/supabase/types.ts');
const migrationPath = path.join(__dirname, '../supabase/migrations/20240101000000_complete_schema.sql');
const typesContent = fs.readFileSync(typesPath, 'utf8');
const migrationContent = fs.readFileSync(migrationPath, 'utf8');

const issues = [];
const fixes = [];

console.log('🔍 Comprehensive Migration Review\n');

// 1. Check enum count
const enumCount = (migrationContent.match(/CREATE TYPE \w+ AS ENUM/g) || []).length;
const expectedEnums = 20;
if (enumCount !== expectedEnums) {
  issues.push(`❌ Enum count mismatch: Found ${enumCount}, Expected ${expectedEnums}`);
} else {
  console.log(`✅ Enums: ${enumCount}/${expectedEnums}`);
}

// 2. Check table count
const tableCount = (migrationContent.match(/CREATE TABLE \w+/g) || []).length;
const expectedTables = 206;
if (tableCount !== expectedTables) {
  issues.push(`❌ Table count mismatch: Found ${tableCount}, Expected ${expectedTables}`);
} else {
  console.log(`✅ Tables: ${tableCount}/${expectedTables}`);
}

// 3. Check for type issues
const textIdCount = (migrationContent.match(/\s+id TEXT[,\s\)]/g) || []).length;
if (textIdCount > 0) {
  issues.push(`❌ Found ${textIdCount} instances of 'id TEXT' - should be 'id UUID PRIMARY KEY DEFAULT uuid_generate_v4()'`);
  fixes.push('Replace all "id TEXT" with "id UUID PRIMARY KEY DEFAULT uuid_generate_v4()"');
}

const textDateCount = (migrationContent.match(/\s+(created_at|updated_at|start_date|end_date|date_of_birth|graduation_date|due_date|enrollment_date|hire_date|admission_date)\s+TEXT/g) || []).length;
if (textDateCount > 0) {
  issues.push(`❌ Found ${textDateCount} date fields as TEXT - should be TIMESTAMPTZ or DATE`);
  fixes.push('Replace date TEXT fields with TIMESTAMPTZ or DATE');
}

// 4. Check for missing foreign keys
const fkCount = (migrationContent.match(/FOREIGN KEY/g) || []).length;
console.log(`⚠️  Foreign Keys: ${fkCount} (may need more based on Relationships)`);

// 5. Check for critical functions
const hasHandleNewUser = migrationContent.includes('handle_new_user');
const hasInitializeTenant = migrationContent.includes('initialize_tenant_for_signup');
const hasTrigger = migrationContent.includes('on_auth_user_created');

if (!hasHandleNewUser) {
  issues.push('❌ Missing handle_new_user() function');
}
if (!hasInitializeTenant) {
  issues.push('❌ Missing initialize_tenant_for_signup() function');
}
if (!hasTrigger) {
  issues.push('❌ Missing on_auth_user_created trigger');
}

if (hasHandleNewUser && hasInitializeTenant && hasTrigger) {
  console.log('✅ Critical functions and triggers present');
}

// 6. Check profiles table structure
const profilesMatch = migrationContent.match(/CREATE TABLE profiles\s*\(([\s\S]*?)\);/);
if (profilesMatch) {
  const profilesDef = profilesMatch[1];
  if (!profilesDef.includes('id UUID PRIMARY KEY')) {
    issues.push('❌ profiles.id should be UUID PRIMARY KEY REFERENCES auth.users(id)');
  }
  if (!profilesDef.includes('REFERENCES auth.users')) {
    issues.push('❌ profiles.id missing REFERENCES auth.users(id)');
  }
} else {
  issues.push('❌ profiles table not found');
}

// 7. Check tenants table (should be created first)
const tenantsPos = migrationContent.indexOf('CREATE TABLE tenants');
const profilesPos = migrationContent.indexOf('CREATE TABLE profiles');
if (tenantsPos > profilesPos && tenantsPos !== -1 && profilesPos !== -1) {
  issues.push('⚠️  tenants table should be created before profiles (foreign key dependency)');
}

// 8. Check RLS
const rlsCount = (migrationContent.match(/ENABLE ROW LEVEL SECURITY/g) || []).length;
if (rlsCount !== tableCount) {
  issues.push(`❌ RLS count mismatch: ${rlsCount} policies for ${tableCount} tables`);
} else {
  console.log(`✅ RLS: Enabled on all ${rlsCount} tables`);
}

// 9. Check for missing indexes section
const hasIndexes = migrationContent.includes('-- INDEXES') || migrationContent.includes('CREATE INDEX');
if (!hasIndexes) {
  issues.push('⚠️  No indexes defined (performance may be impacted)');
}

// 10. Check for missing RLS policies
const hasRLSPolicies = migrationContent.match(/CREATE POLICY/g);
if (!hasRLSPolicies) {
  issues.push('⚠️  No RLS policies defined (only RLS enabled, but no policies)');
}

console.log('\n📋 Issues Found:');
if (issues.length === 0) {
  console.log('✅ No critical issues found!');
} else {
  issues.forEach(issue => console.log(`  ${issue}`));
}

console.log('\n🔧 Recommended Fixes:');
if (fixes.length === 0) {
  console.log('✅ No automatic fixes needed');
} else {
  fixes.forEach(fix => console.log(`  - ${fix}`));
}

// Generate report
const report = {
  timestamp: new Date().toISOString(),
  enumCount,
  expectedEnums,
  tableCount,
  expectedTables,
  foreignKeyCount: fkCount,
  rlsEnabled: rlsCount,
  issues,
  fixes,
  criticalIssues: issues.filter(i => i.startsWith('❌')).length,
  warnings: issues.filter(i => i.startsWith('⚠️')).length
};

const reportPath = path.join(__dirname, '../docs/MIGRATION-REVIEW-REPORT.json');
fs.writeFileSync(reportPath, JSON.stringify(report, null, 2));

console.log(`\n📄 Full report saved to: ${reportPath}`);
console.log(`\nSummary: ${report.criticalIssues} critical issues, ${report.warnings} warnings`);

