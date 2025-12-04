/**
 * Remove ALL comment lines except section headers
 * This will make the migration cleaner and avoid parsing issues
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const migrationPath = path.join(__dirname, '../supabase/migrations/20240101000000_complete_schema.sql');
let content = fs.readFileSync(migrationPath, 'utf8');

console.log('🔧 Removing all non-essential comments...\n');

// Keep only section header comments (with ===)
// Remove all other comment lines
const lines = content.split('\n');
const cleaned = [];
let removed = 0;

for (let i = 0; i < lines.length; i++) {
  const line = lines[i];
  const trimmed = line.trim();

  // Keep section headers
  if (trimmed.startsWith('-- ============================================================================')) {
    cleaned.push(line);
  }
  // Keep the file header comments (first few lines)
  else if (i < 20 && trimmed.startsWith('--')) {
    cleaned.push(line);
  }
  // Remove all other comment lines
  else if (trimmed.startsWith('--')) {
    removed++;
    // Don't add this line
    continue;
  }
  // Keep all non-comment lines
  else {
    cleaned.push(line);
  }
}

content = cleaned.join('\n');

fs.writeFileSync(migrationPath, content);

console.log(`✅ Removed ${removed} comment lines`);
console.log('📄 Migration cleaned - only section headers remain');

