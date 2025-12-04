import fs from 'fs';

const migrationFile = 'supabase/migrations/20240101000000_complete_schema.sql';
const seedFile = 'supabase/seed.sql';

const migration = fs.readFileSync(migrationFile, 'utf8');
const seed = fs.readFileSync(seedFile, 'utf8');

console.log('🔍 VERIFYING SEED FILE COMPATIBILITY\n');
console.log('='.repeat(60));

// Extract table definitions from migration
const tableDefs = new Map();
let currentTable = null;
let currentColumns = [];

const lines = migration.split('\n');
for (let i = 0; i < lines.length; i++) {
  const line = lines[i].trim();

  const tableMatch = line.match(/^CREATE TABLE (\w+)/);
  if (tableMatch) {
    if (currentTable) {
      tableDefs.set(currentTable, [...currentColumns]);
    }
    currentTable = tableMatch[1];
    currentColumns = [];
  }

  if (currentTable && line) {
    // Extract column names
    const colMatch = line.match(/^(\w+)\s+(TEXT|UUID|NUMERIC|BOOLEAN|TIMESTAMPTZ|DATE|JSONB|INTEGER|BIGINT|SMALLINT|REAL|DOUBLE|TIME|INTERVAL|BYTEA)/);
    if (colMatch) {
      currentColumns.push(colMatch[1]);
    }
    // Also match columns with NOT NULL or other modifiers
    const colMatch2 = line.match(/^\s+(\w+)\s+(TEXT|UUID|NUMERIC|BOOLEAN|TIMESTAMPTZ|DATE|JSONB)/);
    if (colMatch2 && !currentColumns.includes(colMatch2[1])) {
      currentColumns.push(colMatch2[1]);
    }
  }

  if (line === ');' || line.match(/^ALTER TABLE/)) {
    if (currentTable) {
      tableDefs.set(currentTable, [...currentColumns]);
    }
    currentTable = null;
  }
}

// Extract INSERT statements from seed
const insertPattern = /INSERT INTO (\w+)\s*\(([^)]+)\)/gi;
const issues = [];
const seedLines = seed.split('\n');

for (let i = 0; i < seedLines.length; i++) {
  const line = seedLines[i];
  const match = line.match(/INSERT INTO (\w+)\s*\(([^)]+)\)/i);

  if (match) {
    const tableName = match[1];
    const columns = match[2].split(',').map(c => c.trim());

    if (!tableDefs.has(tableName)) {
      issues.push({
        line: i + 1,
        table: tableName,
        issue: `Table "${tableName}" does not exist in migration`,
        columns: columns
      });
    } else {
      const tableColumns = tableDefs.get(tableName);
      for (const col of columns) {
        if (!tableColumns.includes(col)) {
          issues.push({
            line: i + 1,
            table: tableName,
            issue: `Column "${col}" does not exist in table "${tableName}"`,
            columns: columns,
            availableColumns: tableColumns
          });
        }
      }
    }
  }
}

if (issues.length > 0) {
  console.log(`\n❌ Found ${issues.length} compatibility issues:\n`);
  issues.forEach(issue => {
    console.log(`  Line ${issue.line}: ${issue.issue}`);
    if (issue.availableColumns) {
      console.log(`    Available columns: ${issue.availableColumns.slice(0, 10).join(', ')}${issue.availableColumns.length > 10 ? '...' : ''}`);
    }
    console.log('');
  });
} else {
  console.log('\n✅ Seed file is compatible with migration!');
}

console.log('\n' + '='.repeat(60));

