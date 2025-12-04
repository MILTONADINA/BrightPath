/**
 * Fix RLS policy syntax - ensure all policies have proper CREATE POLICY statements
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const migrationPath = path.join(__dirname, '../supabase/migrations/20240101000000_complete_schema.sql');
let content = fs.readFileSync(migrationPath, 'utf8');

console.log('🔧 Fixing RLS policy syntax...\n');

// Find patterns like "-- activities: Tenant isolation" followed by policy without CREATE
// Pattern: -- table_name: Comment\n-- CREATE POLICY or just policy code
const brokenPolicyPattern = /^-- (\w+): Tenant isolation\s*\n(?:-- )?CREATE POLICY "(\w+)" ON \1\s*\n\s*FOR ALL USING/gm;

let fixed = 0;

// Fix policies that have "-- " prefix on CREATE POLICY line
content = content.replace(/^-- (CREATE POLICY)/gm, '$1');
fixed += (content.match(/^-- (CREATE POLICY)/gm) || []).length;

// Also fix any remaining "-- " prefixes on policy lines
content = content.replace(/^-- (  FOR ALL USING)/gm, '$1');
content = content.replace(/^-- (  FOR SELECT USING)/gm, '$1');
content = content.replace(/^-- (  FOR INSERT)/gm, '$1');
content = content.replace(/^-- (  FOR UPDATE)/gm, '$1');
content = content.replace(/^-- (  FOR DELETE)/gm, '$1');
content = content.replace(/^-- (  WITH CHECK)/gm, '$1');

// Fix any policies that are missing CREATE POLICY statement
// Pattern: -- table: Comment followed by FOR ALL USING
content = content.replace(
  /^-- (\w+): Tenant isolation\s*\n\s*FOR ALL USING/gm,
  (match, tableName) => {
    const policyName = `${tableName}_tenant_isolation`;
    return `-- ${tableName}: Tenant isolation\nCREATE POLICY "${policyName}" ON ${tableName}\n  FOR ALL USING`;
  }
);

fs.writeFileSync(migrationPath, content);

console.log(`✅ Fixed RLS policy syntax`);
console.log('📄 Migration updated');

