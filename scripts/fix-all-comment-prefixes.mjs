/**
 * Fix ALL missing comment prefixes in one go
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const migrationPath = path.join(__dirname, '../supabase/migrations/20240101000000_complete_schema.sql');
let content = fs.readFileSync(migrationPath, 'utf8');

console.log('🔧 Fixing ALL missing comment prefixes...\n');

// Fix all lines that start with table_name: but don't have -- prefix
// Pattern: word: Tenant isolation (not starting with --)
let fixed = 0;
const lines = content.split('\n');
const fixedLines = lines.map(line => {
  // Match lines like "table_name: Tenant isolation" or "table_name: Users can"
  if (/^[a-z_]+: (Tenant isolation|Users can|Role-based)/.test(line) && !line.startsWith('--')) {
    fixed++;
    return `-- ${line}`;
  }
  return line;
});

content = fixedLines.join('\n');
fs.writeFileSync(migrationPath, content);

console.log(`✅ Fixed ${fixed} missing comment prefixes`);
console.log('📄 Migration updated');

