import fs from 'fs';

const file = 'supabase/migrations/20240101000000_complete_schema.sql';
let content = fs.readFileSync(file, 'utf8');
const lines = content.split('\n');

const seenIndexes = new Set();
const cleaned = [];
let removed = 0;

// Process each line
for (let i = 0; i < lines.length; i++) {
  const line = lines[i];
  const match = line.match(/CREATE INDEX (idx_\w+) ON/);

  if (match) {
    const indexName = match[1];
    if (seenIndexes.has(indexName)) {
      // This is a duplicate, skip it
      removed++;
      console.log(`  Removing duplicate at line ${i + 1}: ${indexName}`);
      continue;
    } else {
      // First occurrence, keep it
      seenIndexes.add(indexName);
      cleaned.push(line);
    }
  } else {
    cleaned.push(line);
  }
}

content = cleaned.join('\n');
fs.writeFileSync(file, content);

console.log(`\n✅ Removed ${removed} duplicate indexes`);
console.log('📄 Migration cleaned');

