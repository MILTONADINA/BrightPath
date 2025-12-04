/**
 * Remove ALL inline foreign key constraints - they're all in the enhancements section
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const migrationPath = path.join(__dirname, '../supabase/migrations/20240101000000_complete_schema.sql');
let content = fs.readFileSync(migrationPath, 'utf8');

console.log('🔧 Removing all inline foreign key constraints...\n');

// Find where enhancements section starts
const enhancementsStart = content.indexOf('-- ============================================================================\n-- COMPREHENSIVE ENHANCEMENTS');

if (enhancementsStart === -1) {
  console.error('Could not find enhancements section');
  process.exit(1);
}

// Get content before enhancements (tables section)
const tablesSection = content.substring(0, enhancementsStart);
const enhancementsSection = content.substring(enhancementsStart);

// Remove all ALTER TABLE ... ADD CONSTRAINT ... FOREIGN KEY statements from tables section
// But keep ALTER TABLE ... ENABLE ROW LEVEL SECURITY
let cleanedTablesSection = tablesSection;

// Pattern 1: Standalone FK constraint lines
cleanedTablesSection = cleanedTablesSection.replace(/ALTER TABLE \w+ ADD CONSTRAINT \w+ FOREIGN KEY[^;]*;\s*\n/g, '');

// Pattern 2: FK constraint followed by ENABLE RLS (keep the ENABLE RLS)
cleanedTablesSection = cleanedTablesSection.replace(/ALTER TABLE (\w+) ADD CONSTRAINT \w+ FOREIGN KEY[^;]*;\s*\n\s*ALTER TABLE \1 ENABLE ROW LEVEL SECURITY;/g,
  'ALTER TABLE $1 ENABLE ROW LEVEL SECURITY;');

// Pattern 3: FK constraint in CREATE TABLE (inline REFERENCES)
// This is trickier - we need to remove REFERENCES clauses from column definitions
// But keep them if they're in the enhancements section
// Actually, inline REFERENCES in CREATE TABLE are fine - they're evaluated after table creation
// The issue is ALTER TABLE statements that run immediately

// Count how many we removed
const beforeCount = (tablesSection.match(/ALTER TABLE \w+ ADD CONSTRAINT \w+ FOREIGN KEY/g) || []).length;
const afterCount = (cleanedTablesSection.match(/ALTER TABLE \w+ ADD CONSTRAINT \w+ FOREIGN KEY/g) || []).length;

console.log(`Removed ${beforeCount - afterCount} inline foreign key constraints`);

// Recombine
const newContent = cleanedTablesSection + enhancementsSection;

fs.writeFileSync(migrationPath, newContent);

console.log('✅ All inline foreign key constraints removed');
console.log('   (They\'re all in the enhancements section after all tables are created)');

