/**
 * Complete migration generator from types.ts
 * Extracts all tables, columns, constraints, and generates full SQL migration
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const typesPath = path.join(__dirname, '../src/integrations/supabase/types.ts');
const typesContent = fs.readFileSync(typesPath, 'utf8');

// Extract enums from Constants
const constantsMatch = typesContent.match(/export const Constants = \{([\s\S]*?)\} as const/);
const enums = {};

if (constantsMatch) {
  const constantsContent = constantsMatch[1];
  const enumBlockMatch = constantsContent.match(/Enums: \{([\s\S]*?)\}/);
  if (enumBlockMatch) {
    const enumContent = enumBlockMatch[1];
    const enumRegex = /(\w+):\s*\[([\s\S]*?)\]/g;
    let match;
    while ((match = enumRegex.exec(enumContent)) !== null) {
      const enumName = match[1];
      const valuesStr = match[2];
      const values = valuesStr.match(/"([^"]+)"/g)?.map(v => v.replace(/"/g, '')) || [];
      enums[enumName] = values;
    }
  }
}

// Extract table definitions
const tablesSection = typesContent.match(/Tables:\s*\{([\s\S]*?)\}\s*Enums:/);
if (!tablesSection) {
  console.error('Could not find Tables section');
  process.exit(1);
}

const tablesContent = tablesSection[1];
const tables = {};

// Extract each table definition
const tableRegex = /(\w+):\s*\{\s*Row:\s*\{([\s\S]*?)\}\s*Insert:[\s\S]*?Relationships:[\s\S]*?\],?\s*\}/g;
let tableMatch;

while ((tableMatch = tableRegex.exec(tablesContent)) !== null) {
  const tableName = tableMatch[1];
  const rowContent = tableMatch[2];

  // Extract columns from Row type
  const columns = {};
  const columnRegex = /(\w+):\s*([^;]+?)(?=\s+\w+:|$)/g;
  let colMatch;

  while ((colMatch = columnRegex.exec(rowContent)) !== null) {
    const colName = colMatch[1];
    const colType = colMatch[2].trim();

    // Parse TypeScript type to SQL type
    let sqlType = 'TEXT';
    let nullable = true;
    let defaultValue = null;

    if (colType.includes('| null')) {
      nullable = true;
    } else if (!colType.includes('?')) {
      nullable = false;
    }

    if (colType.includes('string')) {
      sqlType = 'TEXT';
    } else if (colType.includes('number')) {
      sqlType = 'NUMERIC';
    } else if (colType.includes('boolean')) {
      sqlType = 'BOOLEAN';
    } else if (colType.includes('Json')) {
      sqlType = 'JSONB';
    } else if (colType.includes('string[]')) {
      sqlType = 'TEXT[]';
    } else if (colType.match(/\w+_enum/)) {
      const enumMatch = colType.match(/(\w+_enum)/);
      if (enumMatch) {
        sqlType = enumMatch[1];
      }
    } else if (colType.includes('string') && colName.includes('_id')) {
      sqlType = 'UUID';
    }

    // Check for default values in Insert type
    const insertMatch = typesContent.match(new RegExp(`${tableName}:\\s*\\{[\\s\\S]*?Insert:\\s*\\{([\\s\\S]*?)\\}`, 'm'));
    if (insertMatch) {
      const insertContent = insertMatch[1];
      const colInsertMatch = insertContent.match(new RegExp(`${colName}[?:]\\s*([^;]+)`, 'm'));
      if (colInsertMatch && colInsertMatch[1].includes('uuid_generate_v4')) {
        defaultValue = 'uuid_generate_v4()';
      } else if (colInsertMatch && colInsertMatch[1].includes('NOW()')) {
        defaultValue = 'NOW()';
      } else if (colInsertMatch && colInsertMatch[1].includes('DEFAULT')) {
        const defaultMatch = colInsertMatch[1].match(/DEFAULT\s+([^,}]+)/);
        if (defaultMatch) {
          defaultValue = defaultMatch[1].trim();
        }
      }
    }

    columns[colName] = {
      type: sqlType,
      nullable,
      defaultValue
    };
  }

  tables[tableName] = { columns };
}

console.log(`Extracted ${Object.keys(tables).length} tables`);
console.log(`Extracted ${Object.keys(enums).length} enums`);

// Generate SQL migration
let sql = `-- Complete Database Schema Migration
-- Generated from src/integrations/supabase/types.ts
-- Total Tables: ${Object.keys(tables).length}
-- Total Enums: ${Object.keys(enums).length}
-- Generated: ${new Date().toISOString()}
--
-- IMPORTANT: This migration includes ALL tables, enums, and basic structure.
-- RLS policies, indexes, and functions need to be added separately.
-- Run: supabase db reset (or supabase migration up) to apply.

-- ============================================================================
-- EXTENSIONS
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ============================================================================
-- ENUMS
-- ============================================================================

`;

// Generate enum SQL
for (const [enumName, values] of Object.entries(enums)) {
  if (values.length > 0) {
    const valuesList = values.map(v => `'${v}'`).join(', ');
    sql += `CREATE TYPE ${enumName} AS ENUM (${valuesList});\n`;
  }
}

sql += `\n-- ============================================================================
-- TABLES
-- ============================================================================

`;

// Generate table SQL
for (const [tableName, tableDef] of Object.entries(tables)) {
  sql += `-- Table: ${tableName}\n`;
  sql += `CREATE TABLE ${tableName} (\n`;

  const colDefs = [];
  for (const [colName, colDef] of Object.entries(tableDef.columns)) {
    let colSql = `  ${colName} ${colDef.type}`;

    if (colName === 'id' && colDef.type === 'UUID') {
      colSql += ` PRIMARY KEY DEFAULT uuid_generate_v4()`;
    } else {
      if (colDef.defaultValue) {
        colSql += ` DEFAULT ${colDef.defaultValue}`;
      }
      if (!colDef.nullable && colName !== 'id') {
        colSql += ` NOT NULL`;
      }
    }

    colDefs.push(colSql);
  }

  sql += colDefs.join(',\n');
  sql += `\n);\n\n`;

  // Add tenant_id foreign key if present
  if (tableDef.columns.tenant_id && tableName !== 'tenants') {
    sql += `ALTER TABLE ${tableName} ADD CONSTRAINT ${tableName}_tenant_id_fkey `;
    sql += `FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE;\n\n`;
  }

  // Enable RLS
  sql += `ALTER TABLE ${tableName} ENABLE ROW LEVEL SECURITY;\n\n`;
}

sql += `-- ============================================================================
-- INDEXES
-- ============================================================================
-- Add indexes for common query patterns
-- Example: CREATE INDEX idx_${Object.keys(tables)[0]}_tenant_id ON ${Object.keys(tables)[0]}(tenant_id);
-- ============================================================================

-- ============================================================================
-- RLS POLICIES
-- ============================================================================
-- Add RLS policies for tenant isolation
-- Example: CREATE POLICY "${Object.keys(tables)[0]}_tenant_isolation" ON ${Object.keys(tables)[0]} FOR ALL USING (tenant_id = (SELECT tenant_id FROM profiles WHERE id = auth.uid()));
-- ============================================================================

-- ============================================================================
-- FUNCTIONS & TRIGGERS
-- ============================================================================
-- Add functions and triggers as needed
-- ============================================================================

`;

// Write to file
const outputPath = path.join(__dirname, '../supabase/migrations/20240101000000_complete_schema.sql');
fs.writeFileSync(outputPath, sql);

console.log(`\nComplete migration written to: ${outputPath}`);
console.log(`File size: ${(fs.statSync(outputPath).size / 1024).toFixed(2)} KB`);

