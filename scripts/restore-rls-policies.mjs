/**
 * Restore all RLS policies that were incorrectly commented out
 * The script incorrectly flagged user_roles, auth.uid() as invalid columns
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const migrationPath = path.join(__dirname, '../supabase/migrations/20240101000000_complete_schema.sql');
let content = fs.readFileSync(migrationPath, 'utf8');

console.log('🔧 Restoring incorrectly commented-out RLS policies...\n');

// Find and restore all FIXME policies
const fixmePattern = /-- FIXME: Policy (\w+) on (\w+) - invalid columns: [^\n]+\n-- (CREATE POLICY[^\n]+\n[\s\S]*?)(?=\n-- FIXME:|CREATE POLICY|-- =|$)/g;

let restored = 0;
content = content.replace(fixmePattern, (match, policyName, tableName, policyCode) => {
  // Remove the -- prefix from each line
  const restoredPolicy = policyCode.replace(/^-- /gm, '');
  console.log(`  ✅ Restored policy ${policyName} on ${tableName}`);
  restored++;
  return restoredPolicy;
});

// Also handle single-line FIXME comments
content = content.replace(/-- FIXME: Policy [^\n]+\n-- (CREATE POLICY[^\n]+)/g, (match, policyLine) => {
  restored++;
  return policyLine;
});

fs.writeFileSync(migrationPath, content);

console.log(`\n✅ Restored ${restored} RLS policies`);
console.log('📄 Migration updated');

