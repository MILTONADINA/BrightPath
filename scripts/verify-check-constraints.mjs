import fs from 'fs';

const file = 'supabase/migrations/20240101000000_complete_schema.sql';
const content = fs.readFileSync(file, 'utf8');
const lines = content.split('\n');

console.log('🔍 VERIFYING CHECK CONSTRAINTS\n');
console.log('='.repeat(60));

const issues = [];

for (let i = 0; i < lines.length; i++) {
  const line = lines[i];

  // Check for CHECK constraints with subqueries
  if (line.match(/CHECK.*\(SELECT/i) || line.match(/CHECK.*SELECT/i)) {
    issues.push({
      line: i + 1,
      issue: 'CHECK constraint contains subquery (not allowed in PostgreSQL)',
      content: line.trim().substring(0, 100)
    });
  }
}

if (issues.length > 0) {
  console.log(`\n❌ Found ${issues.length} CHECK constraint issues:\n`);
  issues.forEach(issue => {
    console.log(`  Line ${issue.line}: ${issue.issue}`);
    console.log(`    ${issue.content}\n`);
  });
} else {
  console.log('\n✅ All CHECK constraints are valid (no subqueries)');
}

console.log('\n' + '='.repeat(60));

