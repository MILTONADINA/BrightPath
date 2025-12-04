/**
 * Remove duplicate academic_years table definition (the one before core tables)
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const migrationPath = path.join(__dirname, '../supabase/migrations/20240101000000_complete_schema.sql');
let content = fs.readFileSync(migrationPath, 'utf8');

console.log('🔧 Removing duplicate academic_years definition...\n');

// Find core tables section
const coreTablesStart = content.indexOf('-- Core tables (must be created first');

if (coreTablesStart === -1) {
  console.error('Could not find core tables section');
  process.exit(1);
}

// Find the academic_years table definition BEFORE core tables
const beforeCore = content.substring(0, coreTablesStart);

// Match academic_years table definition (from -- Table: to ENABLE ROW LEVEL SECURITY)
const academicYearsMatch = beforeCore.match(/(-- Table: academic_years[\s\S]*?ALTER TABLE academic_years ENABLE ROW LEVEL SECURITY;)/);

if (academicYearsMatch) {
  // Remove it
  content = content.replace(academicYearsMatch[0], '');
  console.log('✅ Removed duplicate academic_years definition (before core tables)');
} else {
  console.log('⚠️  No duplicate academic_years found before core tables');
}

// Also remove any remaining inline FK constraints from tables section
const enhancementsStart = content.indexOf('-- ============================================================================\n-- COMPREHENSIVE ENHANCEMENTS');
const tablesSection = content.substring(0, enhancementsStart);

// Remove ALL inline FK constraints
let cleaned = tablesSection.replace(
  /ALTER TABLE \w+ ADD CONSTRAINT \w+.*?FOREIGN KEY[^;]*?;\s*\n/gi,
  ''
);

// Recombine
const newContent = cleaned + content.substring(enhancementsStart);

fs.writeFileSync(migrationPath, newContent);

console.log('✅ Removed all inline foreign key constraints');
console.log('   All foreign keys are in enhancements section');

