import fs from 'fs';

const file = 'supabase/migrations/20240101000000_complete_schema.sql';
const content = fs.readFileSync(file, 'utf8');
const lines = content.split('\n');

const indexMap = new Map(); // index_name -> [line numbers]

// Find all CREATE INDEX statements
for (let i = 0; i < lines.length; i++) {
  const line = lines[i];
  const match = line.match(/CREATE INDEX (idx_\w+) ON/);
  if (match) {
    const indexName = match[1];
    if (!indexMap.has(indexName)) {
      indexMap.set(indexName, []);
    }
    indexMap.get(indexName).push(i + 1);
  }
}

// Find duplicates
const duplicates = [];
for (const [indexName, lineNumbers] of indexMap.entries()) {
  if (lineNumbers.length > 1) {
    duplicates.push({ name: indexName, lines: lineNumbers });
  }
}

if (duplicates.length > 0) {
  console.log(`Found ${duplicates.length} duplicate indexes:\n`);
  duplicates.forEach(dup => {
    console.log(`  ${dup.name}: lines ${dup.lines.join(', ')}`);
  });
} else {
  console.log('✅ No duplicate indexes found');
}

