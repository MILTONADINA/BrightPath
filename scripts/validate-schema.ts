/**
 * Schema Validation Script
 * 
 * Validates that all tables referenced in API code exist in database migrations.
 * Run via: npm run db:validate
 * 
 * This script:
 * 1. Extracts table names from supabase/migrations/*.sql
 * 2. Extracts .from('table_name') calls from src/lib/api/*.ts
 * 3. Reports any tables in code but missing from migrations
 * 4. Exits with code 1 if mismatches found (for CI)
 */

import * as fs from 'fs';
import * as path from 'path';
import { fileURLToPath } from 'url';

// ESM compatibility
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Configuration
const MIGRATIONS_DIR = path.join(__dirname, '../supabase/migrations');
const API_DIR = path.join(__dirname, '../apps/portal/src/lib/api');
const TYPES_FILE = path.join(__dirname, '../apps/portal/src/integrations/supabase/types.ts');
const MIN_API_FILES = 250;

// Tables that are known to be handled specially or exist without matching the regex
const IGNORED_TABLES = new Set([
  'users', // auth.users is Supabase managed
  'buckets', // storage.buckets is Supabase managed
  'objects', // storage.objects is Supabase managed
]);

interface ValidationResult {
  tablesInMigrations: Set<string>;
  tablesInCode: Set<string>;
  tablesInTypes: Set<string>;
  missingFromMigrations: string[];
  missingFromTypes: string[];
  unusedTables: string[];
}

function extractTablesFromMigrations(): Set<string> {
  const tables = new Set<string>();
  const migrationFiles = fs.readdirSync(MIGRATIONS_DIR)
    .filter(f => f.endsWith('.sql'))
    .sort();

  for (const file of migrationFiles) {
    const content = fs.readFileSync(path.join(MIGRATIONS_DIR, file), 'utf-8');
    
    // Find all operations with their indices
    const operations: { type: 'create' | 'drop', table: string, index: number }[] = [];
    
    // First normalize whitespace in the content
    const normalizedContent = content.replace(/\s+/g, ' ');

    // Match CREATE TABLE or CREATE VIEW
    // Handles both: CREATE TABLE public.table_name AND CREATE TABLE "public"."table_name"
    const createRegex = /CREATE\s+(?:OR\s+REPLACE\s+)?(?:TABLE|VIEW)\s+(?:IF\s+NOT\s+EXISTS\s+)?(?:"?public"?\.)?"?(\w+)"?/gi;
    let createMatch;
    while ((createMatch = createRegex.exec(normalizedContent)) !== null) {
      operations.push({ type: 'create', table: createMatch[1].toLowerCase(), index: createMatch.index });
    }

    // Match DROP TABLE or DROP VIEW
    // Handles both: DROP TABLE public.table_name AND DROP TABLE "public"."table_name"
    const dropRegex = /DROP\s+(?:TABLE|VIEW)(?:\s+IF\s+EXISTS)?\s+(?:"?public"?\.)?"?(\w+)"?/gi;
    let dropMatch;
    while ((dropMatch = dropRegex.exec(normalizedContent)) !== null) {
      operations.push({ type: 'drop', table: dropMatch[1].toLowerCase(), index: dropMatch.index });
    }

    // Sort by index to process in order
    operations.sort((a, b) => a.index - b.index);

    // Apply operations
    for (const op of operations) {
      if (op.type === 'create') {
        tables.add(op.table);
      } else {
        tables.delete(op.table);
      }
    }
  }

  return tables;
}

function walkTypeScriptFiles(directory: string): string[] {
  const files: string[] = [];
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    const candidate = path.join(directory, entry.name);
    if (entry.isDirectory()) files.push(...walkTypeScriptFiles(candidate));
    else if (entry.isFile() && entry.name.endsWith('.ts')) files.push(candidate);
  }
  return files;
}

function extractTablesFromCode(): Set<string> {
  const tables = new Set<string>();
  const apiFiles = walkTypeScriptFiles(API_DIR);
  if (apiFiles.length < MIN_API_FILES) {
    throw new Error(
      `API scan reached only ${apiFiles.length} TypeScript files; expected at least ${MIN_API_FILES}`,
    );
  }

  for (const file of apiFiles) {
    const content = fs.readFileSync(file, 'utf-8');
    
    // Match .from('table_name') calls
    const fromMatches = content.matchAll(/\.from\(['"](\w+)['"]\)/g);
    for (const match of fromMatches) {
      const tableName = match[1].toLowerCase();
      if (!IGNORED_TABLES.has(tableName)) {
        tables.add(tableName);
      }
    }
  }

  return tables;
}

function extractTablesFromTypes(): Set<string> {
  const tables = new Set<string>();
  
  if (!fs.existsSync(TYPES_FILE)) {
    console.warn('Warning: types.ts not found');
    return tables;
  }

  const content = fs.readFileSync(TYPES_FILE, 'utf-8');
  
  // Match table definitions in the Types interface
  // Pattern: six spaces followed by table_name: {
  const tableMatches = content.matchAll(/^\s{6}(\w+):\s*\{$/gm);
  for (const match of tableMatches) {
    const tableName = match[1].toLowerCase();
    // Filter out non-table entries
    if (!['row', 'insert', 'update', 'args', 'returns'].includes(tableName)) {
      tables.add(tableName);
    }
  }

  return tables;
}

function validate(): ValidationResult {
  const tablesInMigrations = extractTablesFromMigrations();
  const tablesInCode = extractTablesFromCode();
  const tablesInTypes = extractTablesFromTypes();

  const missingFromMigrations = [...tablesInCode].filter(t => !tablesInMigrations.has(t));
  const missingFromTypes = [...tablesInCode].filter(t => !tablesInTypes.has(t));
  const unusedTables = [...tablesInMigrations].filter(t => !tablesInCode.has(t) && !IGNORED_TABLES.has(t));

  return {
    tablesInMigrations,
    tablesInCode,
    tablesInTypes,
    missingFromMigrations,
    missingFromTypes,
    unusedTables,
  };
}

function selftest() {
  const files = walkTypeScriptFiles(API_DIR);
  if (files.length < MIN_API_FILES) {
    throw new Error(`recursive API corpus floor failed: ${files.length}`);
  }
  if (!files.some(file => path.dirname(file) !== API_DIR)) {
    throw new Error('recursive API scan did not reach a subdirectory');
  }
  if (IGNORED_TABLES.has('user_roles')) {
    throw new Error('user_roles must not be excluded from schema validation');
  }
  console.log(`PASS: schema validator recursively scans ${files.length} API files and includes user_roles`);
}

function main() {
  console.log('🔍 Validating database schema consistency...\n');

  const result = validate();

  console.log(`📊 Summary:`);
  console.log(`   Tables in migrations: ${result.tablesInMigrations.size}`);
  console.log(`   Tables in API code:   ${result.tablesInCode.size}`);
  console.log(`   Tables in types.ts:   ${result.tablesInTypes.size}\n`);

  let hasErrors = false;

  if (result.missingFromMigrations.length > 0) {
    hasErrors = true;
    console.log('❌ Tables used in code but MISSING from migrations:');
    for (const table of result.missingFromMigrations.sort()) {
      console.log(`   - ${table}`);
    }
    console.log('');
  }

  if (result.missingFromTypes.length > 0) {
    // Missing generated contracts must fail CI; warning-only behavior let API
    // code compile against a schema that the checked-in client did not know.
    hasErrors = true;
    console.log('⚠️  Tables used in code but MISSING from types.ts:');
    for (const table of result.missingFromTypes.sort()) {
      console.log(`   - ${table}`);
    }
    console.log('   → Run: npm run db:types');
    console.log('');
  }

  if (result.unusedTables.length > 50) {
    // Only warn if excessive unused tables (some unused is normal)
    console.log(`ℹ️  ${result.unusedTables.length} tables in migrations not referenced in API code`);
    console.log('   (This may be normal if tables are accessed via RPC or Edge Functions)\n');
  }

  if (hasErrors) {
    console.log('❌ Validation FAILED - fix missing tables before merging');
    process.exit(1);
  } else {
    console.log('✅ Validation PASSED - all tables in code exist in migrations');
    process.exit(0);
  }
}

if (process.argv.includes('--selftest')) selftest();
else main();
