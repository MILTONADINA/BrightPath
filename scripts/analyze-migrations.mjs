import fs from 'fs';
import path from 'path';

const migrationsDir = 'supabase/migrations';
const files = fs.readdirSync(migrationsDir).filter(f => f.endsWith('.sql'));

console.log('🔍 ANALYZING MIGRATION FILES\n');
console.log('='.repeat(60));

const issues = [];

for (const file of files) {
  const filePath = path.join(migrationsDir, file);
  const content = fs.readFileSync(filePath, 'utf8');
  const lines = content.split('\n');

  console.log(`\n📄 ${file}`);
  console.log(`   Lines: ${lines.length}`);

  // Check for common issues
  const fileIssues = [];

  // 1. Check for duplicate timestamps
  const timestampMatch = file.match(/^(\d+)_/);
  if (timestampMatch) {
    const timestamp = timestampMatch[1];
    const duplicates = files.filter(f => f.startsWith(timestamp + '_') && f !== file);
    if (duplicates.length > 0) {
      fileIssues.push({
        type: 'DUPLICATE_TIMESTAMP',
        severity: 'HIGH',
        message: `Duplicate timestamp ${timestamp} with: ${duplicates.join(', ')}`
      });
    }
  }

  // 2. Check for auth.users references (if not Supabase)
  const authUsersRefs = (content.match(/auth\.users/g) || []).length;
  const authUidRefs = (content.match(/auth\.uid\(\)/g) || []).length;
  if (authUsersRefs > 0 || authUidRefs > 0) {
    fileIssues.push({
      type: 'SUPABASE_DEPENDENCY',
      severity: 'INFO',
      message: `References Supabase auth: ${authUsersRefs} auth.users, ${authUidRefs} auth.uid() calls`
    });
  }

  // 3. Check for inline REFERENCES in CREATE TABLE
  const inlineRefs = (content.match(/CREATE TABLE[\s\S]*?REFERENCES\s+\w+\(id\)/g) || []).length;
  if (inlineRefs > 0) {
    fileIssues.push({
      type: 'INLINE_REFERENCES',
      severity: 'MEDIUM',
      message: `Found ${inlineRefs} inline REFERENCES in CREATE TABLE (may cause circular dependency)`
    });
  }

  // 4. Check for function before definition
  const functionDefs = (content.match(/CREATE\s+(OR\s+REPLACE\s+)?FUNCTION\s+(\w+)/gi) || []).map(m => {
    const match = m.match(/FUNCTION\s+(\w+)/i);
    return match ? match[1] : null;
  }).filter(Boolean);

  const functionCalls = (content.match(/EXECUTE\s+FUNCTION\s+(\w+)/gi) || []).map(m => {
    const match = m.match(/FUNCTION\s+(\w+)/i);
    return match ? match[1] : null;
  }).filter(Boolean);

  for (const func of functionCalls) {
    const funcDefIndex = content.indexOf(`FUNCTION ${func}`);
    const funcCallIndex = content.indexOf(`FUNCTION ${func}()`);
    if (funcDefIndex === -1) {
      fileIssues.push({
        type: 'MISSING_FUNCTION',
        severity: 'HIGH',
        message: `Function ${func}() is called but not defined`
      });
    } else if (funcCallIndex < funcDefIndex) {
      fileIssues.push({
        type: 'FUNCTION_ORDER',
        severity: 'HIGH',
        message: `Function ${func}() is called before it's defined`
      });
    }
  }

  // 5. Check for TEXT foreign keys that should be UUID
  const textFkPattern = /(\w+_id)\s+TEXT\s+(NOT\s+NULL\s+)?(,|\))/g;
  const textFks = [];
  let match;
  while ((match = textFkPattern.exec(content)) !== null) {
    textFks.push(match[1]);
  }
  if (textFks.length > 0) {
    fileIssues.push({
      type: 'TEXT_FOREIGN_KEY',
      severity: 'MEDIUM',
      message: `Potential TEXT foreign keys (should be UUID?): ${textFks.slice(0, 5).join(', ')}${textFks.length > 5 ? '...' : ''}`
    });
  }

  // 6. Check for CHECK constraints with non-existent columns
  const checkConstraints = content.match(/ADD\s+CONSTRAINT\s+\w+\s+CHECK\s+\([^)]+\)/gi) || [];
  for (const constraint of checkConstraints) {
    const columnMatch = constraint.match(/CHECK\s+\((\w+)/);
    if (columnMatch) {
      const column = columnMatch[1];
      // Try to find the table this constraint is on
      const tableMatch = content.substring(0, content.indexOf(constraint)).match(/ALTER\s+TABLE\s+(\w+)\s+ADD\s+CONSTRAINT/);
      if (tableMatch) {
        const tableName = tableMatch[1];
        const tableDef = content.match(new RegExp(`CREATE TABLE\\s+${tableName}[\\s\\S]*?\\);`, 'i'));
        if (tableDef && !tableDef[0].includes(column)) {
          fileIssues.push({
            type: 'INVALID_CHECK_CONSTRAINT',
            severity: 'HIGH',
            message: `CHECK constraint references non-existent column: ${tableName}.${column}`
          });
        }
      }
    }
  }

  // 7. Count tables, enums, functions, triggers
  const tableCount = (content.match(/CREATE TABLE\s+\w+/gi) || []).length;
  const enumCount = (content.match(/CREATE TYPE\s+\w+/gi) || []).length;
  const functionCount = (content.match(/CREATE\s+(OR\s+REPLACE\s+)?FUNCTION/gi) || []).length;
  const triggerCount = (content.match(/CREATE TRIGGER/gi) || []).length;
  const fkCount = (content.match(/ADD CONSTRAINT.*FOREIGN KEY/gi) || []).length;
  const indexCount = (content.match(/CREATE INDEX/gi) || []).length;
  const policyCount = (content.match(/CREATE POLICY/gi) || []).length;

  console.log(`   Tables: ${tableCount}`);
  console.log(`   Enums: ${enumCount}`);
  console.log(`   Functions: ${functionCount}`);
  console.log(`   Triggers: ${triggerCount}`);
  console.log(`   Foreign Keys: ${fkCount}`);
  console.log(`   Indexes: ${indexCount}`);
  console.log(`   RLS Policies: ${policyCount}`);

  if (fileIssues.length > 0) {
    console.log(`\n   ⚠️  Issues found: ${fileIssues.length}`);
    fileIssues.forEach(issue => {
      const icon = issue.severity === 'HIGH' ? '❌' : issue.severity === 'MEDIUM' ? '⚠️' : 'ℹ️';
      console.log(`   ${icon} [${issue.severity}] ${issue.type}: ${issue.message}`);
    });
    issues.push({ file, issues: fileIssues });
  } else {
    console.log(`\n   ✅ No issues found`);
  }
}

console.log('\n' + '='.repeat(60));
console.log('\n📊 SUMMARY');
console.log(`Total migration files: ${files.length}`);
console.log(`Files with issues: ${issues.length}`);

if (issues.length > 0) {
  console.log('\n🔴 Files requiring attention:');
  issues.forEach(({ file, issues: fileIssues }) => {
    const highSeverity = fileIssues.filter(i => i.severity === 'HIGH').length;
    const mediumSeverity = fileIssues.filter(i => i.severity === 'MEDIUM').length;
    console.log(`   ${file}: ${highSeverity} HIGH, ${mediumSeverity} MEDIUM issues`);
  });
} else {
  console.log('\n✅ All migrations appear to be clean!');
}

