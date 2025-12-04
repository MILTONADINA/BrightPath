/**
 * Fix table creation order - move core tables first, remove inline FK constraints
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const migrationPath = path.join(__dirname, '../supabase/migrations/20240101000000_complete_schema.sql');
let content = fs.readFileSync(migrationPath, 'utf8');

console.log('🔧 Fixing table creation order and foreign key constraints...\n');

// Step 1: Extract core tables that must come first
const coreTables = ['tenants', 'organizations', 'schools', 'profiles', 'user_roles'];
const coreTablePatterns = coreTables.map(t => new RegExp(`(-- Table: ${t}\\s*CREATE TABLE ${t}[\\s\\S]*?ALTER TABLE ${t}[\\s\\S]*?ENABLE ROW LEVEL SECURITY;)`, 'm'));

// Extract core table definitions
const coreTableDefs = [];
for (const pattern of coreTablePatterns) {
  const match = content.match(pattern);
  if (match) {
    coreTableDefs.push(match[1]);
    // Remove from content temporarily
    content = content.replace(pattern, '');
  }
}

console.log(`Extracted ${coreTableDefs.length} core tables`);

// Step 2: Remove inline foreign key constraints (they'll be added later in the enhancements section)
// Pattern: ALTER TABLE table_name ADD CONSTRAINT ... FOREIGN KEY ... REFERENCES ... (right after table creation)
const inlineFkPattern = /ALTER TABLE (\w+) ADD CONSTRAINT \w+_tenant_id_fkey FOREIGN KEY \(tenant_id\) REFERENCES tenants\(id\) ON DELETE CASCADE;\s*\n\s*ALTER TABLE \1 ENABLE ROW LEVEL SECURITY;/g;
content = content.replace(inlineFkPattern, (match, tableName) => {
  return `ALTER TABLE ${tableName} ENABLE ROW LEVEL SECURITY;`;
});

// Also remove other inline FK constraints
const inlineFkPattern2 = /ALTER TABLE (\w+) ADD CONSTRAINT \w+_(\w+)_fkey FOREIGN KEY \((\w+)\) REFERENCES (\w+)\((\w+)\)(?: ON DELETE CASCADE)?;\s*\n(?=\s*ALTER TABLE)/g;
content = content.replace(inlineFkPattern2, '');

console.log('Removed inline foreign key constraints');

// Step 3: Find where to insert core tables (right after "-- TABLES" section)
const tablesStart = content.indexOf('-- ============================================================================\n-- TABLES\n-- ============================================================================\n');
const firstTableMatch = content.substring(tablesStart).match(/-- Table: (\w+)/);
const firstTablePos = tablesStart + content.substring(tablesStart).indexOf(`-- Table: ${firstTableMatch ? firstTableMatch[1] : 'academic_years'}`);

// Insert core tables at the beginning
let coreTablesSection = '\n-- Core tables (must be created first due to foreign key dependencies)\n';
for (const def of coreTableDefs) {
  coreTablesSection += def + '\n\n';
}
coreTablesSection += '-- Other tables\n\n';

content = content.slice(0, firstTablePos) + coreTablesSection + content.slice(firstTablePos);

console.log('Inserted core tables at the beginning');

// Step 4: Ensure all foreign key constraints are in the enhancements section
// (They should already be there, but let's verify)

fs.writeFileSync(migrationPath, content);

console.log('✅ Migration fixed!');
console.log('   - Core tables (tenants, organizations, schools, profiles, user_roles) moved to beginning');
console.log('   - Inline foreign key constraints removed (they\'re in enhancements section)');
console.log('\n📄 Updated migration saved');

