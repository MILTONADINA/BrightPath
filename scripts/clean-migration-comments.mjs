/**
 * Remove all comment lines that might cause SQL parsing issues
 * Keep only essential comments
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const migrationPath = path.join(__dirname, '../supabase/migrations/20240101000000_complete_schema.sql');
let content = fs.readFileSync(migrationPath, 'utf8');

console.log('🔧 Cleaning migration comments...\n');

// Remove standalone comment lines (lines that are only comments with nothing after)
// But keep comments that are before CREATE statements
const lines = content.split('\n');
const cleaned = [];
let removed = 0;

for (let i = 0; i < lines.length; i++) {
  const line = lines[i];
  const trimmed = line.trim();

  // Keep essential section headers
  if (trimmed.startsWith('-- ============================================================================')) {
    cleaned.push(line);
  }
  // Keep comments before CREATE statements (they're documentation)
  else if (trimmed.startsWith('--') && i + 1 < lines.length && lines[i + 1].trim().startsWith('CREATE')) {
    cleaned.push(line);
  }
  // Remove standalone comment-only lines
  else if (trimmed.startsWith('--') && trimmed.length > 2 && !trimmed.includes('CREATE')) {
    // Check if next line is also a comment or empty
    const nextLine = i + 1 < lines.length ? lines[i + 1].trim() : '';
    if (nextLine === '' || nextLine.startsWith('--')) {
      removed++;
      continue; // Skip this comment line
    }
    cleaned.push(line);
  }
  // Keep all non-comment lines
  else {
    cleaned.push(line);
  }
}

content = cleaned.join('\n');

// Also remove empty comment lines (just "--")
content = content.replace(/^--\s*$/gm, '');

fs.writeFileSync(migrationPath, content);

console.log(`✅ Removed ${removed} standalone comment lines`);
console.log('📄 Migration cleaned');

