/**
 * Script to generate complete migration from types.ts
 * This extracts all tables, enums, and generates SQL migration
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Read types.ts file
const typesPath = path.join(__dirname, '../src/integrations/supabase/types.ts');
const typesContent = fs.readFileSync(typesPath, 'utf8');

// Extract enums
const enumRegex = /export type Enums = \{([\s\S]*?)\}/;
const enumMatch = typesContent.match(enumRegex);
const enums = {};

if (enumMatch) {
  const enumContent = enumMatch[1];
  // Extract enum definitions like: app_role: "owner" | "admin" | ...
  const enumDefRegex = /(\w+):\s*"([^"]+)"(?:\s*\|\s*"([^"]+)")*/g;
  let match;
  while ((match = enumDefRegex.exec(enumContent)) !== null) {
    const enumName = match[1];
    const values = [match[2]];
    // Continue extracting values
    let valueMatch;
    while ((valueMatch = /"([^"]+)"/g.exec(match[0])) !== null) {
      if (valueMatch[1] !== match[2]) {
        values.push(valueMatch[1]);
      }
    }
    enums[enumName] = [...new Set(values)]; // Remove duplicates
  }
}

// Extract table names
const tableRegex = /Tables:\s*\{([\s\S]*?)\}\s*Enums:/;
const tablesMatch = typesContent.match(tableRegex);
const tableNames = [];

if (tablesMatch) {
  const tablesContent = tablesMatch[1];
  // Extract table names: table_name: {
  const tableNameRegex = /(\w+):\s*\{/g;
  let match;
  while ((match = tableNameRegex.exec(tablesContent)) !== null) {
    tableNames.push(match[1]);
  }
}

console.log(`Found ${tableNames.length} tables`);
console.log(`Found ${Object.keys(enums).length} enums`);

// Generate SQL migration
let sql = `-- Complete Database Schema Migration
-- Generated from src/integrations/supabase/types.ts
-- Total Tables: ${tableNames.length}
-- Total Enums: ${Object.keys(enums).length}
-- Generated: ${new Date().toISOString()}

-- Enable necessary extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Create Enums
`;

// Generate enum SQL
for (const [enumName, values] of Object.entries(enums)) {
  const valuesList = values.map(v => `'${v}'`).join(', ');
  sql += `CREATE TYPE ${enumName} AS ENUM (${valuesList});\n`;
}

sql += `\n-- Note: This is a template migration.\n`;
sql += `-- Full table definitions need to be extracted from types.ts Row definitions.\n`;
sql += `-- Tables found: ${tableNames.join(', ')}\n`;

// Write to file
const outputPath = path.join(__dirname, '../supabase/migrations/20240101000000_complete_schema_template.sql');
fs.writeFileSync(outputPath, sql);

console.log(`Template migration written to: ${outputPath}`);
console.log(`\nNext steps:`);
console.log(`1. Extract full table definitions from types.ts`);
console.log(`2. Add all RLS policies`);
console.log(`3. Add all indexes`);
console.log(`4. Add all functions and triggers`);

