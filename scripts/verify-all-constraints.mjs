import fs from 'fs';

const file = 'supabase/migrations/20240101000000_complete_schema.sql';
const content = fs.readFileSync(file, 'utf8');
const lines = content.split('\n');

// Extract all table definitions with their columns
const tables = new Map();
let currentTable = null;
let currentColumns = [];

for (let i = 0; i < lines.length; i++) {
  const line = lines[i].trim();

  // Start of table definition
  const tableMatch = line.match(/^CREATE TABLE (\w+)/);
  if (tableMatch) {
    currentTable = tableMatch[1];
    currentColumns = [];
    tables.set(currentTable, currentColumns);
  }

  // Parse column definitions
  if (currentTable && line) {
    // Match column definitions: column_name TYPE
    const colMatch = line.match(/^(\w+)\s+(TEXT|UUID|NUMERIC|BOOLEAN|TIMESTAMPTZ|DATE|JSONB|INTEGER|BIGINT|SMALLINT|REAL|DOUBLE|TIME|INTERVAL|BYTEA|ARRAY|ENUM)/);
    if (colMatch) {
      currentColumns.push(colMatch[1]);
    }

    // Match column definitions with NOT NULL or other modifiers
    const colMatch2 = line.match(/^(\w+)\s+(TEXT|UUID|NUMERIC|BOOLEAN|TIMESTAMPTZ|DATE|JSONB)/);
    if (colMatch2 && !currentColumns.includes(colMatch2[1])) {
      currentColumns.push(colMatch2[1]);
    }
  }

  // End of table definition
  if (line === ');' || line.match(/^ALTER TABLE/)) {
    currentTable = null;
  }
}

// Check all constraints
console.log('🔍 VERIFYING ALL CONSTRAINTS\n');
console.log('='.repeat(60));

const issues = [];

for (let i = 0; i < lines.length; i++) {
  const line = lines[i].trim();

  // Check UNIQUE constraints
  const uniqueMatch = line.match(/ALTER TABLE (\w+) ADD CONSTRAINT \w+ UNIQUE\s*\(([^)]+)\)/);
  if (uniqueMatch) {
    const tableName = uniqueMatch[1];
    const columns = uniqueMatch[2].split(',').map(c => c.trim());
    const tableCols = tables.get(tableName) || [];

    for (const col of columns) {
      if (!tableCols.includes(col)) {
        issues.push({
          line: i + 1,
          type: 'UNIQUE',
          table: tableName,
          column: col,
          issue: `Column "${col}" does not exist in table "${tableName}"`
        });
      }
    }
  }

  // Check FOREIGN KEY constraints
  const fkMatch = line.match(/ALTER TABLE (\w+) ADD CONSTRAINT \w+ FOREIGN KEY\s*\(([^)]+)\) REFERENCES (\w+)\(([^)]+)\)/);
  if (fkMatch) {
    const tableName = fkMatch[1];
    const columns = fkMatch[2].split(',').map(c => c.trim());
    const tableCols = tables.get(tableName) || [];

    for (const col of columns) {
      if (!tableCols.includes(col)) {
        issues.push({
          line: i + 1,
          type: 'FOREIGN KEY',
          table: tableName,
          column: col,
          issue: `Column "${col}" does not exist in table "${tableName}"`
        });
      }
    }
  }
}

if (issues.length > 0) {
  console.log(`\n❌ Found ${issues.length} constraint issues:\n`);
  issues.forEach(issue => {
    console.log(`  Line ${issue.line}: ${issue.issue}`);
    console.log(`    Type: ${issue.type}, Table: ${issue.table}, Column: ${issue.column}\n`);
  });
} else {
  console.log('\n✅ All constraints reference valid columns!');
}

console.log('\n' + '='.repeat(60));

