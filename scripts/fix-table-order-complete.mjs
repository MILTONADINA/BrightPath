/**
 * Complete fix: Move academic_years and other tables that reference core tables
 * to come AFTER core tables section
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const migrationPath = path.join(__dirname, '../supabase/migrations/20240101000000_complete_schema.sql');
let content = fs.readFileSync(migrationPath, 'utf8');

console.log('🔧 Fixing table order completely...\n');

// Find core tables section
const coreTablesStart = content.indexOf('-- Core tables (must be created first');
const coreTablesEnd = content.indexOf('-- Other tables');

if (coreTablesStart === -1 || coreTablesEnd === -1) {
  console.error('Could not find core tables section boundaries');
  process.exit(1);
}

// Extract academic_years table (it's before core tables)
const academicYearsMatch = content.match(/(-- Table: academic_years[\s\S]*?ALTER TABLE academic_years ENABLE ROW LEVEL SECURITY;)/);
if (!academicYearsMatch) {
  console.log('⚠️  academic_years table not found before core tables');
} else {
  const academicYearsDef = academicYearsMatch[1];

  // Remove it from before core tables
  content = content.replace(academicYearsMatch[0], '');

  // Insert it after "Other tables" comment
  const otherTablesPos = content.indexOf('-- Other tables');
  const insertPos = content.indexOf('\n', otherTablesPos) + 1;

  content = content.slice(0, insertPos) + '\n' + academicYearsDef + '\n\n' + content.slice(insertPos);

  console.log('✅ Moved academic_years after core tables');
}

// Also remove any inline FK constraints that reference tables not yet created
// Remove ALL ALTER TABLE ... ADD CONSTRAINT ... FOREIGN KEY from tables section
const enhancementsStart = content.indexOf('-- ============================================================================\n-- COMPREHENSIVE ENHANCEMENTS');
const tablesSection = content.substring(0, enhancementsStart);

// Remove all inline FK constraints
let cleanedTables = tablesSection.replace(
  /ALTER TABLE \w+ ADD CONSTRAINT \w+.*?FOREIGN KEY[^;]*?;\s*\n/gi,
  ''
);

// Recombine
const newContent = cleanedTables + content.substring(enhancementsStart);

fs.writeFileSync(migrationPath, newContent);

console.log('✅ Table order fixed');
console.log('   Core tables first, then other tables');
console.log('   All inline FK constraints removed');

