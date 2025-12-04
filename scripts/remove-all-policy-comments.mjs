import fs from 'fs';

const file = 'supabase/migrations/20240101000000_complete_schema.sql';
let content = fs.readFileSync(file, 'utf8');

// Remove all comment lines matching the pattern
const lines = content.split('\n');
const cleaned = [];
let removed = 0;

for (let i = 0; i < lines.length; i++) {
  const line = lines[i];
  const trimmed = line.trim();

  // Remove comment lines matching: -- table_name: Tenant isolation / Users can / Role-based
  if (/^-- [a-z_]+: (Tenant isolation|Users can|Role-based)$/.test(trimmed)) {
    removed++;
    continue; // Skip this line
  }

  cleaned.push(line);
}

content = cleaned.join('\n');
fs.writeFileSync(file, content);

console.log(`✅ Removed ${removed} comment lines`);
console.log('📄 Migration cleaned');

