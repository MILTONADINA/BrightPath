/**
 * Remove the remaining inline foreign key constraint
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const migrationPath = path.join(__dirname, '../supabase/migrations/20240101000000_complete_schema.sql');
let content = fs.readFileSync(migrationPath, 'utf8');

console.log('🔧 Removing remaining inline foreign key constraints...\n');

// Find enhancements section
const enhancementsStart = content.indexOf('-- ============================================================================\n-- COMPREHENSIVE ENHANCEMENTS');

if (enhancementsStart === -1) {
  console.error('Could not find enhancements section');
  process.exit(1);
}

// Split content
const tablesSection = content.substring(0, enhancementsStart);
const enhancementsSection = content.substring(enhancementsStart);

// Remove ALL ALTER TABLE ... ADD CONSTRAINT ... FOREIGN KEY from tables section
// But keep ALTER TABLE ... ENABLE ROW LEVEL SECURITY
let cleaned = tablesSection;

// More aggressive pattern - match any ALTER TABLE with FOREIGN KEY
cleaned = cleaned.replace(/ALTER TABLE \w+ ADD CONSTRAINT \w+.*?FOREIGN KEY[^;]*?;\s*\n/gi, '');

// Also handle multi-line FK constraints
cleaned = cleaned.replace(/ALTER TABLE \w+ ADD CONSTRAINT \w+.*?FOREIGN KEY[^;]*?ON DELETE[^;]*?;\s*\n/gi, '');

// Count
const before = (tablesSection.match(/ALTER TABLE \w+ ADD CONSTRAINT \w+.*FOREIGN KEY/gi) || []).length;
const after = (cleaned.match(/ALTER TABLE \w+ ADD CONSTRAINT \w+.*FOREIGN KEY/gi) || []).length;

console.log(`Removed ${before - after} inline foreign key constraints`);

// Recombine
const newContent = cleaned + enhancementsSection;

fs.writeFileSync(migrationPath, newContent);

console.log('✅ Done');

