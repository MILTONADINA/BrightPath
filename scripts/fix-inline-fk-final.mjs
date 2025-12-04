/**
 * Final fix - remove ALL inline FK constraints using line-by-line approach
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const migrationPath = path.join(__dirname, '../supabase/migrations/20240101000000_complete_schema.sql');
let lines = fs.readFileSync(migrationPath, 'utf8').split('\n');

console.log('🔧 Removing ALL inline foreign key constraints (line by line)...\n');

// Find enhancements section
let enhancementsStartLine = -1;
for (let i = 0; i < lines.length; i++) {
  if (lines[i].includes('-- COMPREHENSIVE ENHANCEMENTS')) {
    enhancementsStartLine = i;
    break;
  }
}

if (enhancementsStartLine === -1) {
  console.error('Could not find enhancements section');
  process.exit(1);
}

// Process only tables section (before enhancements)
let removed = 0;
const newLines = [];

for (let i = 0; i < enhancementsStartLine; i++) {
  const line = lines[i];

  // Skip lines that are ALTER TABLE ... ADD CONSTRAINT ... FOREIGN KEY
  if (line.match(/ALTER TABLE \w+ ADD CONSTRAINT \w+.*FOREIGN KEY/)) {
    removed++;
    continue; // Skip this line
  }

  newLines.push(line);
}

// Add enhancements section and everything after
for (let i = enhancementsStartLine; i < lines.length; i++) {
  newLines.push(lines[i]);
}

fs.writeFileSync(migrationPath, newLines.join('\n'));

console.log(`✅ Removed ${removed} inline foreign key constraint lines`);
console.log('   All foreign keys are in the enhancements section');

