/**
 * Comprehensive migration review and validation
 * Checks completeness, validity, and alignment with types.ts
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

console.log('🔍 Comprehensive Migration Review\n');
console.log('='.repeat(60));

const report = {
  timestamp: new Date().toISOString(),
  checks: {},
  issues: [],
  warnings: [],
  fixes: []
};

// 1. Enum Validation
console.log('\n1. ENUM VALIDATION');
const enumCount = (migrationContent.match(/CREATE TYPE \w+ AS ENUM/g) || []).length;
const expectedEnums = 20;
report.checks.enums = { found: enumCount, expected: expectedEnums };
if (enumCount === expectedEnums) {
  console.log(`   ✅ All ${enumCount} enums present`);
} else {
  report.issues.push(`Enum count mismatch: ${enumCount} vs ${expectedEnums}`);
  console.log(`   ❌ Enum count: ${enumCount}/${expectedEnums}`);
}

// Extract enum names from migration
const migrationEnums = [];
const enumMatches = migrationContent.matchAll(/CREATE TYPE (\w+) AS ENUM/g);
for (const match of enumMatches) {
  migrationEnums.push(match[1]);
}

// Extract enum names from types.ts
const constantsMatch = typesContent.match(/export const Constants = \{([\s\S]*?)\} as const/);
const typesEnums = [];
if (constantsMatch) {
  const enumBlockMatch = constantsMatch[1].match(/Enums: \{([\s\S]*?)\}/);
  if (enumBlockMatch) {
    const enumNames = enumBlockMatch[1].match(/(\w+):/g)?.map(e => e.replace(':', '')) || [];
    typesEnums.push(...enumNames);
  }
}

const missingEnums = typesEnums.filter(e => !migrationEnums.includes(e));
const extraEnums = migrationEnums.filter(e => !typesEnums.includes(e));
if (missingEnums.length > 0) {
  report.issues.push(`Missing enums: ${missingEnums.join(', ')}`);
  console.log(`   ❌ Missing enums: ${missingEnums.join(', ')}`);
}
if (extraEnums.length > 0) {
  report.warnings.push(`Extra enums: ${extraEnums.join(', ')}`);
  console.log(`   ⚠️  Extra enums: ${extraEnums.join(', ')}`);
}

// 2. Table Validation
console.log('\n2. TABLE VALIDATION');
const tableCount = (migrationContent.match(/CREATE TABLE \w+/g) || []).length;
const expectedTables = 206;
report.checks.tables = { found: tableCount, expected: expectedTables };
if (tableCount === expectedTables) {
  console.log(`   ✅ All ${tableCount} tables present`);
} else {
  report.issues.push(`Table count mismatch: ${tableCount} vs ${expectedTables}`);
  console.log(`   ❌ Table count: ${tableCount}/${expectedTables}`);
}

// Extract table names
const migrationTables = [];
const tableMatches = migrationContent.matchAll(/CREATE TABLE (\w+)/g);
for (const match of tableMatches) {
  migrationTables.push(match[1]);
}

// Extract table names from types.ts
const tablesSection = typesContent.match(/Tables:\s*\{([\s\S]*?)\}\s*Enums:/);
const typesTables = [];
if (tablesSection) {
  const tableNameMatches = tablesSection[1].matchAll(/(\w+):\s*\{/g);
  for (const match of tableNameMatches) {
    typesTables.push(match[1]);
  }
}

const missingTables = typesTables.filter(t => !migrationTables.includes(t));
const extraTables = migrationTables.filter(t => !typesTables.includes(t));
if (missingTables.length > 0) {
  report.issues.push(`Missing tables: ${missingTables.slice(0, 10).join(', ')}${missingTables.length > 10 ? '...' : ''}`);
  console.log(`   ❌ Missing ${missingTables.length} tables`);
}
if (extraTables.length > 0) {
  report.warnings.push(`Extra tables: ${extraTables.join(', ')}`);
  console.log(`   ⚠️  Extra tables: ${extraTables.join(', ')}`);
}

// 3. Type Validation
console.log('\n3. TYPE VALIDATION');
const textIdCount = (migrationContent.match(/\s+id\s+TEXT[,\s\)]/g) || []).length;
if (textIdCount > 0) {
  report.issues.push(`${textIdCount} instances of 'id TEXT' found`);
  console.log(`   ❌ Found ${textIdCount} 'id TEXT' (should be UUID)`);
} else {
  console.log(`   ✅ All IDs are UUID`);
}

const uuidIdCount = (migrationContent.match(/\s+id\s+UUID\s+PRIMARY\s+KEY/g) || []).length;
console.log(`   ✅ ${uuidIdCount} UUID PRIMARY KEY definitions found`);

const textDateCount = (migrationContent.match(/\s+(created_at|updated_at|start_date|end_date|date_of_birth|graduation_date|due_date|enrollment_date|hire_date|admission_date)\s+TEXT/g) || []).length;
if (textDateCount > 0) {
  report.issues.push(`${textDateCount} date fields as TEXT found`);
  console.log(`   ❌ Found ${textDateCount} date fields as TEXT`);
} else {
  console.log(`   ✅ All date fields use proper types`);
}

// 4. Foreign Key Validation
console.log('\n4. FOREIGN KEY VALIDATION');
const fkCount = (migrationContent.match(/FOREIGN KEY/g) || []).length;
report.checks.foreignKeys = fkCount;
console.log(`   Found ${fkCount} foreign key constraints`);

// Check profiles table
const profilesMatch = migrationContent.match(/CREATE TABLE profiles\s*\(([\s\S]*?)\);/);
if (profilesMatch) {
  const profilesDef = profilesMatch[1];
  if (profilesDef.includes('REFERENCES auth.users')) {
    console.log(`   ✅ profiles.id references auth.users`);
  } else {
    report.issues.push('profiles.id missing REFERENCES auth.users(id)');
    console.log(`   ❌ profiles.id missing REFERENCES auth.users(id)`);
  }
} else {
  report.issues.push('profiles table not found');
  console.log(`   ❌ profiles table not found`);
}

// 5. RLS Validation
console.log('\n5. RLS VALIDATION');
const rlsCount = (migrationContent.match(/ENABLE ROW LEVEL SECURITY/g) || []).length;
report.checks.rls = rlsCount;
if (rlsCount === tableCount) {
  console.log(`   ✅ RLS enabled on all ${rlsCount} tables`);
} else {
  report.issues.push(`RLS count mismatch: ${rlsCount} for ${tableCount} tables`);
  console.log(`   ❌ RLS: ${rlsCount}/${tableCount} tables`);
}

const policyCount = (migrationContent.match(/CREATE POLICY/g) || []).length;
report.checks.policies = policyCount;
if (policyCount > 0) {
  console.log(`   ⚠️  ${policyCount} RLS policies defined (361 expected in production)`);
} else {
  report.warnings.push('No RLS policies defined (only RLS enabled)');
  console.log(`   ⚠️  No RLS policies defined`);
}

// 6. Function Validation
console.log('\n6. FUNCTION VALIDATION');
const hasHandleNewUser = migrationContent.includes('handle_new_user');
const hasInitializeTenant = migrationContent.includes('initialize_tenant_for_signup');
const hasTrigger = migrationContent.includes('on_auth_user_created');

report.checks.functions = {
  handle_new_user: hasHandleNewUser,
  initialize_tenant_for_signup: hasInitializeTenant,
  on_auth_user_created: hasTrigger
};

if (hasHandleNewUser && hasInitializeTenant && hasTrigger) {
  console.log(`   ✅ All critical functions and triggers present`);
} else {
  if (!hasHandleNewUser) {
    report.issues.push('Missing handle_new_user() function');
    console.log(`   ❌ Missing handle_new_user() function`);
  }
  if (!hasInitializeTenant) {
    report.issues.push('Missing initialize_tenant_for_signup() function');
    console.log(`   ❌ Missing initialize_tenant_for_signup() function`);
  }
  if (!hasTrigger) {
    report.issues.push('Missing on_auth_user_created trigger');
    console.log(`   ❌ Missing on_auth_user_created trigger`);
  }
}

// 7. Table Ordering
console.log('\n7. TABLE ORDERING');
const tenantsPos = migrationContent.indexOf('CREATE TABLE tenants');
const profilesPos = migrationContent.indexOf('CREATE TABLE profiles');
if (tenantsPos !== -1 && profilesPos !== -1) {
  if (tenantsPos < profilesPos) {
    console.log(`   ✅ tenants created before profiles`);
  } else {
    report.warnings.push('tenants should be created before profiles');
    console.log(`   ⚠️  tenants should be created before profiles`);
  }
}

// 8. Index Validation
console.log('\n8. INDEX VALIDATION');
const indexCount = (migrationContent.match(/CREATE INDEX/g) || []).length;
report.checks.indexes = indexCount;
if (indexCount > 0) {
  console.log(`   ✅ ${indexCount} indexes defined`);
} else {
  report.warnings.push('No indexes defined (performance may be impacted)');
  console.log(`   ⚠️  No indexes defined`);
}

// 9. Syntax Validation
console.log('\n9. SYNTAX VALIDATION');
const syntaxErrors = [];
// Check for common syntax errors
if (migrationContent.includes('ON DELETE CASCADE()')) {
  syntaxErrors.push('Found "ON DELETE CASCADE()" - should be "ON DELETE CASCADE"');
}
if (migrationContent.includes('REFERENCES auth.users(id) ON DELETE CASCADE()')) {
  syntaxErrors.push('profiles.id has syntax error in REFERENCES clause');
}

if (syntaxErrors.length > 0) {
  report.issues.push(...syntaxErrors);
  syntaxErrors.forEach(err => console.log(`   ❌ ${err}`));
} else {
  console.log(`   ✅ No obvious syntax errors found`);
}

// Summary
console.log('\n' + '='.repeat(60));
console.log('\n📊 SUMMARY');
console.log(`   Critical Issues: ${report.issues.length}`);
console.log(`   Warnings: ${report.warnings.length}`);
console.log(`   Tables: ${tableCount}/${expectedTables}`);
console.log(`   Enums: ${enumCount}/${expectedEnums}`);
console.log(`   Foreign Keys: ${fkCount}`);
console.log(`   RLS Enabled: ${rlsCount}`);
console.log(`   RLS Policies: ${policyCount}`);
console.log(`   Indexes: ${indexCount}`);

// Save report
const reportPath = path.join(__dirname, '../docs/MIGRATION-REVIEW-REPORT.json');
report.issues = report.issues;
report.warnings = report.warnings;
fs.writeFileSync(reportPath, JSON.stringify(report, null, 2));
console.log(`\n📄 Full report saved to: ${reportPath}`);

if (report.issues.length === 0 && report.warnings.length === 0) {
  console.log('\n✅ Migration is valid and complete!');
  process.exit(0);
} else {
  console.log('\n⚠️  Migration needs fixes before use');
  process.exit(1);
}

