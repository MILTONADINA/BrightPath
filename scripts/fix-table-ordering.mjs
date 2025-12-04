/**
 * Fix table creation order - tenants, organizations, schools, profiles must come first
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const migrationPath = path.join(__dirname, '../supabase/migrations/20240101000000_complete_schema.sql');
let content = fs.readFileSync(migrationPath, 'utf8');

console.log('🔧 Fixing table creation order...\n');

// Extract all table definitions
const tableRegex = /(-- Table: (\w+)\s*CREATE TABLE \2\s*\([\s\S]*?\);[^C]*?ALTER TABLE \2[^C]*?ENABLE ROW LEVEL SECURITY;)/g;
const tables = [];
let match;

while ((match = tableRegex.exec(content)) !== null) {
  tables.push({
    name: match[2],
    fullDefinition: match[1]
  });
}

console.log(`Found ${tables.length} tables`);

// Define core tables that must come first (in order)
const coreTables = ['tenants', 'organizations', 'schools', 'profiles', 'user_roles'];
const coreTableSet = new Set(coreTables);

// Separate core and other tables
const coreTablesList = [];
const otherTablesList = [];

for (const table of tables) {
  if (coreTableSet.has(table.name)) {
    coreTablesList.push(table);
  } else {
    otherTablesList.push(table);
  }
}

// Sort core tables by the defined order
coreTablesList.sort((a, b) => {
  const aIndex = coreTables.indexOf(a.name);
  const bIndex = coreTables.indexOf(b.name);
  return aIndex - bIndex;
});

// Sort other tables alphabetically
otherTablesList.sort((a, b) => a.name.localeCompare(b.name));

// Combine: core tables first, then others
const orderedTables = [...coreTablesList, ...otherTablesList];

console.log(`Reordered: ${coreTablesList.length} core tables first, then ${otherTablesList.length} others`);

// Find the tables section
const tablesStart = content.indexOf('-- ============================================================================\n-- TABLES\n-- ============================================================================\n');
const tablesEnd = content.indexOf('-- ============================================================================\n-- COMPREHENSIVE ENHANCEMENTS');

if (tablesStart === -1 || tablesEnd === -1) {
  console.error('Could not find tables section boundaries');
  process.exit(1);
}

// Rebuild tables section
let newTablesSection = '-- ============================================================================\n-- TABLES\n-- ============================================================================\n';
newTablesSection += '-- Core tables (must be created first due to foreign key dependencies)\n\n';

for (const table of orderedTables) {
  newTablesSection += table.fullDefinition + '\n\n';
}

// Replace tables section
const newContent = content.slice(0, tablesStart) + newTablesSection + content.slice(tablesEnd);

fs.writeFileSync(migrationPath, newContent);

console.log('✅ Table ordering fixed');
console.log('   Core tables (tenants, organizations, schools, profiles, user_roles) now come first');

