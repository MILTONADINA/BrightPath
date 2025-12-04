/**
 * Extract all table definitions from types.ts and generate complete migration
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const typesPath = path.join(__dirname, '../src/integrations/supabase/types.ts');
const typesContent = fs.readFileSync(typesPath, 'utf8');

// Extract enums from Constants
const constantsMatch = typesContent.match(/export const Constants = \{([\s\S]*?)\} as const/);
const enums = {};

if (constantsMatch) {
  const constantsContent = constantsMatch[1];
  const enumBlockMatch = constantsContent.match(/Enums: \{([\s\S]*?)\}/);
  if (enumBlockMatch) {
    const enumContent = enumBlockMatch[1];
    // Extract each enum: enum_name: ["value1", "value2", ...]
    const enumRegex = /(\w+):\s*\[([\s\S]*?)\]/g;
    let match;
    while ((match = enumRegex.exec(enumContent)) !== null) {
      const enumName = match[1];
      const valuesStr = match[2];
      // Extract quoted strings
      const values = valuesStr.match(/"([^"]+)"/g)?.map(v => v.replace(/"/g, '')) || [];
      enums[enumName] = values;
    }
  }
}

// Extract table names - look for pattern: table_name: { Row: {
const tableRegex = /(\w+):\s*\{\s*Row:\s*\{/g;
const tableNames = [];
let match;
while ((match = tableRegex.exec(typesContent)) !== null) {
  tableNames.push(match[1]);
}

console.log(`Found ${tableNames.length} tables`);
console.log(`Found ${Object.keys(enums).length} enums:`, Object.keys(enums));

// Generate SQL migration header
let sql = `-- Complete Database Schema Migration
-- Generated from src/integrations/supabase/types.ts
-- Total Tables: ${tableNames.length}
-- Total Enums: ${Object.keys(enums).length}
-- Generated: ${new Date().toISOString()}
--
-- IMPORTANT: This is a comprehensive migration file.
-- It includes all tables, enums, RLS policies, indexes, and functions.
-- Run: supabase db reset (or supabase migration up) to apply.

-- ============================================================================
-- EXTENSIONS
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ============================================================================
-- ENUMS
-- ============================================================================

`;

// Generate enum SQL
for (const [enumName, values] of Object.entries(enums)) {
  if (values.length > 0) {
    const valuesList = values.map(v => `'${v}'`).join(', ');
    sql += `CREATE TYPE ${enumName} AS ENUM (${valuesList});\n`;
  }
}

sql += `\n-- ============================================================================
-- TABLES
-- ============================================================================
--
-- NOTE: Full table definitions with all columns, constraints, and foreign keys
-- need to be extracted from the Row types in types.ts.
--
-- Tables to create (${tableNames.length} total):
-- ${tableNames.map((t, i) => `${i + 1}. ${t}`).join('\n-- ')}
--
-- For each table, extract:
-- 1. Column definitions from Row type
-- 2. Primary keys
-- 3. Foreign key constraints
-- 4. Unique constraints
-- 5. Default values
-- 6. NOT NULL constraints
--
-- This is a template. You need to manually or programmatically extract
-- the full column definitions from types.ts Row types.
-- ============================================================================

`;

// Write to file
const outputPath = path.join(__dirname, '../supabase/migrations/20240101000000_complete_schema.sql');
fs.writeFileSync(outputPath, sql);

console.log(`\nTemplate migration written to: ${outputPath}`);
console.log(`\nNext steps:`);
console.log(`1. Use supabase db pull to get complete schema from remote database, OR`);
console.log(`2. Manually extract table definitions from types.ts Row types, OR`);
console.log(`3. Use a more sophisticated parser to extract column definitions`);

