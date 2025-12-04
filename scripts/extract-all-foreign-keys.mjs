/**
 * Extract ALL foreign key relationships from types.ts
 * This will be used to add missing foreign keys to the migration
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const typesPath = path.join(__dirname, '../src/integrations/supabase/types.ts');
const typesContent = fs.readFileSync(typesPath, 'utf8');

// Extract Relationships for each table
const tablesSection = typesContent.match(/Tables:\s*\{([\s\S]*?)\}\s*Enums:/);
if (!tablesSection) {
  console.error('Could not find Tables section');
  process.exit(1);
}

const tablesContent = tablesSection[1];
const foreignKeys = {};

// Extract each table definition with Relationships
const tableRegex = /(\w+):\s*\{[\s\S]*?Relationships:\s*\[([\s\S]*?)\]\s*\}/g;
let match;

while ((match = tableRegex.exec(tablesContent)) !== null) {
  const tableName = match[1];
  const relationshipsContent = match[2];

  // Skip if no relationships
  if (!relationshipsContent.trim() || relationshipsContent.trim() === ']') {
    foreignKeys[tableName] = [];
    continue;
  }

  // Extract each relationship
  const relRegex = /\{\s*foreignKeyName:\s*"([^"]+)"[\s\S]*?columns:\s*\["([^"]+)"\][\s\S]*?referencedRelation:\s*"([^"]+)"[\s\S]*?referencedColumns:\s*\["([^"]+)"\]/g;
  let relMatch;

  foreignKeys[tableName] = [];
  while ((relMatch = relRegex.exec(relationshipsContent)) !== null) {
    foreignKeys[tableName].push({
      constraintName: relMatch[1],
      column: relMatch[2],
      referencedTable: relMatch[3],
      referencedColumn: relMatch[4]
    });
  }
}

// Generate SQL for foreign keys
let sql = `-- All Foreign Key Constraints Extracted from types.ts
-- Generated: ${new Date().toISOString()}
-- Total tables with relationships: ${Object.keys(foreignKeys).filter(t => foreignKeys[t].length > 0).length}
-- Total foreign keys: ${Object.values(foreignKeys).reduce((sum, fks) => sum + fks.length, 0)}
-- ============================================================================

`;

let totalFks = 0;
for (const [tableName, fks] of Object.entries(foreignKeys)) {
  if (fks.length > 0) {
    sql += `-- Foreign keys for ${tableName} (${fks.length} constraints)\n`;
    fks.forEach(fk => {
      sql += `ALTER TABLE ${tableName} ADD CONSTRAINT ${fk.constraintName} `;
      sql += `FOREIGN KEY (${fk.column}) REFERENCES ${fk.referencedTable}(${fk.referencedColumn})`;

      // Add ON DELETE CASCADE for tenant_id and profile references
      if (fk.column === 'tenant_id' || fk.referencedTable === 'profiles' || fk.referencedTable === 'auth.users') {
        sql += ` ON DELETE CASCADE`;
      }
      sql += `;\n`;
      totalFks++;
    });
    sql += `\n`;
  }
}

const outputPath = path.join(__dirname, '../supabase/migrations/ALL_FOREIGN_KEYS.sql');
fs.writeFileSync(outputPath, sql);

console.log(`Extracted foreign keys for ${Object.keys(foreignKeys).filter(t => foreignKeys[t].length > 0).length} tables`);
console.log(`Total foreign keys: ${totalFks}`);
console.log(`Saved to: ${outputPath}`);

// Also save as JSON for programmatic use
const jsonPath = path.join(__dirname, '../supabase/migrations/foreign-keys.json');
fs.writeFileSync(jsonPath, JSON.stringify(foreignKeys, null, 2));
console.log(`JSON saved to: ${jsonPath}`);

