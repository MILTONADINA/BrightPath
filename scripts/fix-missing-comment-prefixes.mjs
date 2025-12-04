/**
 * Fix missing -- comment prefixes on RLS policy comments
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const migrationPath = path.join(__dirname, '../supabase/migrations/20240101000000_complete_schema.sql');
let content = fs.readFileSync(migrationPath, 'utf8');

console.log('🔧 Fixing missing comment prefixes...\n');

// Fix lines that are comments but missing -- prefix
// Pattern: word: Comment (not starting with --)
let fixed = 0;
content = content.replace(/^([a-z_]+): Tenant isolation$/gm, (match, tableName) => {
  fixed++;
  return `-- ${tableName}: Tenant isolation`;
});

// Also fix other comment patterns
content = content.replace(/^([a-z_]+): Users can/gm, (match, tableName) => {
  fixed++;
  return `-- ${tableName}: Users can`;
});

content = content.replace(/^([a-z_]+): Role-based/gm, (match, tableName) => {
  fixed++;
  return `-- ${tableName}: Role-based`;
});

fs.writeFileSync(migrationPath, content);

console.log(`✅ Fixed ${fixed} missing comment prefixes`);
console.log('📄 Migration updated');

