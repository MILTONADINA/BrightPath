/**
 * Remove ALL inline foreign key ALTER TABLE statements from tables section
 * They're all duplicated in the enhancements section
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const migrationPath = path.join(__dirname, '../supabase/migrations/20240101000000_complete_schema.sql');
let content = fs.readFileSync(migrationPath, 'utf8');

console.log('🔧 Removing ALL inline foreign key constraints from tables section...\n');

// Find where enhancements section starts
const enhancementsStart = content.indexOf('-- ============================================================================\n-- COMPREHENSIVE ENHANCEMENTS');

if (enhancementsStart === -1) {
  console.error('Could not find enhancements section');
  process.exit(1);
}

// Split into tables section and enhancements section
const tablesSection = content.substring(0, enhancementsStart);
const enhancementsSection = content.substring(enhancementsStart);

// Count before
const beforeCount = (tablesSection.match(/ALTER TABLE \w+ ADD CONSTRAINT \w+.*FOREIGN KEY/gi) || []).length;
console.log(`Found ${beforeCount} inline foreign key constraints in tables section`);

// Remove ALL ALTER TABLE ... ADD CONSTRAINT ... FOREIGN KEY statements
// Pattern: ALTER TABLE table_name ADD CONSTRAINT constraint_name FOREIGN KEY ... ;
let cleanedTablesSection = tablesSection.replace(
  /ALTER TABLE \w+ ADD CONSTRAINT \w+.*?FOREIGN KEY[^;]*;\s*\n/gi,
  ''
);

// Count after
const afterCount = (cleanedTablesSection.match(/ALTER TABLE \w+ ADD CONSTRAINT \w+.*FOREIGN KEY/gi) || []).length;

console.log(`Removed ${beforeCount - afterCount} inline foreign key constraints`);

// Recombine
const newContent = cleanedTablesSection + enhancementsSection;

fs.writeFileSync(migrationPath, newContent);

console.log('✅ All inline foreign key constraints removed');
console.log('   All foreign keys are in the enhancements section (after all tables are created)');

