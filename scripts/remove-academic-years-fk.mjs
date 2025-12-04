/**
 * Remove the specific inline FK constraint for academic_years
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const migrationPath = path.join(__dirname, '../supabase/migrations/20240101000000_complete_schema.sql');
let content = fs.readFileSync(migrationPath, 'utf8');

console.log('🔧 Removing academic_years inline FK constraint...\n');

// Find enhancements section
const enhancementsStart = content.indexOf('-- ============================================================================\n-- COMPREHENSIVE ENHANCEMENTS');

if (enhancementsStart === -1) {
  console.error('Could not find enhancements section');
  process.exit(1);
}

// Only process tables section (before enhancements)
const tablesSection = content.substring(0, enhancementsStart);
const enhancementsSection = content.substring(enhancementsStart);

// Remove the specific constraint
let cleaned = tablesSection.replace(
  /ALTER TABLE academic_years ADD CONSTRAINT academic_years_tenant_id_fkey FOREIGN KEY \(tenant_id\) REFERENCES tenants\(id\) ON DELETE CASCADE;\s*\n/gi,
  ''
);

// Recombine
const newContent = cleaned + enhancementsSection;

fs.writeFileSync(migrationPath, newContent);

console.log('✅ Removed academic_years inline FK constraint');
console.log('   (It\'s in the enhancements section as academic_years_school_id_fkey)');

