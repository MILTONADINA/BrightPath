import fs from 'fs';

const file = 'supabase/migrations/20240101000000_complete_schema.sql';
let content = fs.readFileSync(file, 'utf8');

// Find all CREATE INDEX statements
const indexPattern = /CREATE INDEX (idx_\w+) ON (\w+)\([^)]+\);/g;
const indexes = new Map(); // Map of index_name -> { firstLine, count }
const lines = content.split('\n');
const duplicates = [];

// First pass: find all indexes and track duplicates
for (let i = 0; i < lines.length; i++) {
  const line = lines[i];
  const match = line.match(/CREATE INDEX (idx_\w+) ON (\w+)\([^)]+\);/);
  if (match) {
    const indexName = match[1];
    if (indexes.has(indexName)) {
      const existing = indexes.get(indexName);
      existing.count++;
      existing.lines.push(i + 1);
      duplicates.push({ name: indexName, line: i + 1, content: line.trim() });
    } else {
      indexes.set(indexName, { firstLine: i + 1, count: 1, lines: [i + 1] });
    }
  }
}

console.log(`Found ${indexes.size} unique indexes`);
console.log(`Found ${duplicates.length} duplicate indexes:\n`);

// Remove duplicates (keep first occurrence, remove rest)
let removed = 0;
const cleaned = [];
const seenIndexes = new Set();

for (let i = 0; i < lines.length; i++) {
  const line = lines[i];
  const match = line.match(/CREATE INDEX (idx_\w+) ON (\w+)\([^)]+\);/);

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

