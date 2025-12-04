import fs from 'fs';

const file = 'supabase/migrations/20240101000000_complete_schema.sql';
const content = fs.readFileSync(file, 'utf8');
const lines = content.split('\n');

console.log('🔍 COMPREHENSIVE MIGRATION VERIFICATION\n');
console.log('='.repeat(60));

// 1. Count all SQL statements
const counts = {
  createTable: 0,
  createType: 0,
  createIndex: 0,
  createPolicy: 0,
  alterTable: 0,
  createFunction: 0,
  createTrigger: 0,
  foreignKey: 0,
  uniqueConstraint: 0,
  checkConstraint: 0
};

// 2. Find potential issues
const issues = {
  duplicateIndexes: [],
  missingSemicolons: [],
  invalidComments: [],
  syntaxErrors: [],
  missingColumns: []
};

const indexes = new Map();
const tables = new Set();
const columns = new Map(); // table -> Set of columns

// Parse the file
for (let i = 0; i < lines.length; i++) {
  const line = lines[i].trim();
  const lineNum = i + 1;

  // Count statements
  if (line.match(/^CREATE TABLE (\w+)/)) {
    counts.createTable++;
    const match = line.match(/^CREATE TABLE (\w+)/);
    if (match) tables.add(match[1]);
  }
  if (line.match(/^CREATE TYPE/)) counts.createType++;
  if (line.match(/^CREATE INDEX/)) {
    counts.createIndex++;
    const match = line.match(/CREATE INDEX (idx_\w+)/);
    if (match) {
      const idxName = match[1];
      if (indexes.has(idxName)) {
        issues.duplicateIndexes.push({ name: idxName, lines: [indexes.get(idxName), lineNum] });
      } else {
        indexes.set(idxName, lineNum);
      }
    }
  }
  if (line.match(/^CREATE POLICY/)) counts.createPolicy++;
  if (line.match(/^ALTER TABLE/)) counts.alterTable++;
  if (line.match(/^CREATE (OR REPLACE )?FUNCTION/)) counts.createFunction++;
  if (line.match(/^CREATE TRIGGER/)) counts.createTrigger++;
  if (line.match(/FOREIGN KEY/)) counts.foreignKey++;
  if (line.match(/UNIQUE\s*\(/)) counts.uniqueConstraint++;
  if (line.match(/CHECK\s*\(/)) counts.checkConstraint++;

  // Check for invalid comments (not starting with --)
  if (line && !line.startsWith('--') && !line.startsWith('CREATE') && !line.startsWith('ALTER') &&
      !line.startsWith('DROP') && !line.startsWith('INSERT') && !line.startsWith('UPDATE') &&
      !line.startsWith('DELETE') && !line.startsWith('SELECT') && !line.startsWith('WITH') &&
      !line.match(/^[A-Z_]+/) && line.match(/^[a-z_]+:/)) {
    issues.invalidComments.push({ line: lineNum, content: line.substring(0, 80) });
  }

  // Check for missing semicolons on statements (basic check)
  if (line.match(/^(CREATE|ALTER|DROP)/) && !line.endsWith(';') && !line.endsWith('(') &&
      i + 1 < lines.length && !lines[i + 1].trim().match(/^(FOR|USING|WITH|RETURNS|AS|BEGIN|DECLARE)/)) {
    // This is a basic check, might have false positives
  }
}

// 3. Extract table columns
let currentTable = null;
for (let i = 0; i < lines.length; i++) {
  const line = lines[i].trim();
  const tableMatch = line.match(/^CREATE TABLE (\w+)/);
  if (tableMatch) {
    currentTable = tableMatch[1];
    columns.set(currentTable, new Set());
  }
  if (currentTable && line.match(/^\w+\s+(TEXT|UUID|NUMERIC|BOOLEAN|TIMESTAMPTZ|DATE|JSONB)/)) {
    const colMatch = line.match(/^(\w+)\s+/);
    if (colMatch) {
      columns.get(currentTable)?.add(colMatch[1]);
    }
  }
  if (line === ');' || line.match(/^ALTER TABLE/)) {
    currentTable = null;
  }
}

// 4. Check for references to non-existent columns in constraints
const constraintPattern = /(UNIQUE|FOREIGN KEY|CHECK)\s*\([^)]+\)/g;
for (let i = 0; i < lines.length; i++) {
  const line = lines[i];
  const tableMatch = line.match(/ALTER TABLE (\w+) ADD CONSTRAINT/);
  if (tableMatch) {
    const tableName = tableMatch[1];
    const constraintMatch = line.match(/(UNIQUE|FOREIGN KEY)\s*\(([^)]+)\)/);
    if (constraintMatch && columns.has(tableName)) {
      const colNames = constraintMatch[2].split(',').map(c => c.trim());
      const tableCols = columns.get(tableName);
      for (const colName of colNames) {
        if (!tableCols.has(colName) && !colName.includes('(')) {
          issues.missingColumns.push({
            line: i + 1,
            table: tableName,
            column: colName,
            constraint: constraintMatch[1]
          });
        }
      }
    }
  }
}

// 5. Report results
console.log('\n📊 STATISTICS:');
console.log(`  Tables: ${counts.createTable}`);
console.log(`  Types/Enums: ${counts.createType}`);
console.log(`  Indexes: ${counts.createIndex}`);
console.log(`  RLS Policies: ${counts.createPolicy}`);
console.log(`  ALTER TABLE statements: ${counts.alterTable}`);
console.log(`  Functions: ${counts.createFunction}`);
console.log(`  Triggers: ${counts.createTrigger}`);
console.log(`  Foreign Keys: ${counts.foreignKey}`);
console.log(`  Unique Constraints: ${counts.uniqueConstraint}`);
console.log(`  Check Constraints: ${counts.checkConstraint}`);

console.log('\n🔍 ISSUES FOUND:');

if (issues.duplicateIndexes.length > 0) {
  console.log(`\n  ❌ Duplicate Indexes (${issues.duplicateIndexes.length}):`);
  issues.duplicateIndexes.forEach(dup => {
    console.log(`     - ${dup.name} at lines ${dup.lines.join(', ')}`);
  });
} else {
  console.log('  ✅ No duplicate indexes');
}

if (issues.invalidComments.length > 0) {
  console.log(`\n  ⚠️  Invalid Comments (${issues.invalidComments.length}):`);
  issues.invalidComments.slice(0, 10).forEach(issue => {
    console.log(`     - Line ${issue.line}: ${issue.content}`);
  });
  if (issues.invalidComments.length > 10) {
    console.log(`     ... and ${issues.invalidComments.length - 10} more`);
  }
} else {
  console.log('  ✅ No invalid comments');
}

if (issues.missingColumns.length > 0) {
  console.log(`\n  ❌ Missing Columns in Constraints (${issues.missingColumns.length}):`);
  issues.missingColumns.forEach(issue => {
    console.log(`     - Line ${issue.line}: Table "${issue.table}" constraint references non-existent column "${issue.column}"`);
  });
} else {
  console.log('  ✅ No missing column references');
}

console.log('\n' + '='.repeat(60));
console.log('\n✅ Verification complete!');

