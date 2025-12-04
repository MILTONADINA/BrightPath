/**
 * Extract all foreign key relationships from types.ts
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

// Extract table definitions with Relationships
const tableRegex = /(\w+):\s*\{[\s\S]*?Relationships:\s*\[([\s\S]*?)\]\s*\}/g;
let match;

while ((match = tableRegex.exec(tablesContent)) !== null) {
  const tableName = match[1];
  const relationshipsContent = match[2];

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
let sql = `-- Foreign Key Constraints Extracted from types.ts
-- Generated: ${new Date().toISOString()}
--
-- Add these constraints after table creation
-- ============================================================================

`;

for (const [tableName, fks] of Object.entries(foreignKeys)) {
  if (fks.length > 0) {
    sql += `-- Foreign keys for ${tableName}\n`;
    fks.forEach(fk => {
      // Skip tenant_id as it's already added
      if (fk.column === 'tenant_id' && fk.referencedTable === 'tenants') {
        return;
      }
      sql += `-- ALTER TABLE ${tableName} ADD CONSTRAINT ${fk.constraintName} `;
      sql += `FOREIGN KEY (${fk.column}) REFERENCES ${fk.referencedTable}(${fk.referencedColumn});\n`;
    });
    sql += `\n`;
  }
}

const outputPath = path.join(__dirname, '../supabase/migrations/FOREIGN_KEYS.sql');
fs.writeFileSync(outputPath, sql);

console.log(`Extracted foreign keys for ${Object.keys(foreignKeys).length} tables`);
console.log(`Total foreign keys: ${Object.values(foreignKeys).reduce((sum, fks) => sum + fks.length, 0)}`);
console.log(`Saved to: ${outputPath}`);

