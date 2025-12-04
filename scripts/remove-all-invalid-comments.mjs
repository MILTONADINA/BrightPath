import fs from 'fs';

const file = 'supabase/migrations/20240101000000_complete_schema.sql';
let content = fs.readFileSync(file, 'utf8');

// Remove all lines that look like comments but don't start with --
// Pattern: table_name: Description or Note: description
const lines = content.split('\n');
const cleaned = [];
let removed = 0;

for (let i = 0; i < lines.length; i++) {
  const line = lines[i];
  const trimmed = line.trim();

  // Remove lines that look like comments but don't start with --
  // Examples:
  // - "impersonation_sessions: Tenant isolation..."
  // - "Messages: Users can view..."
  // - "Profiles: Users can view..."
  // - "Note: ..."
  if (
    /^[a-z_]+: (Tenant isolation|Users can|Role-based)/.test(trimmed) ||
    /^[A-Z][a-z]+: (Users can|Tenant isolation|Role-based)/.test(trimmed) ||
    /^Note:/.test(trimmed)
  ) {
    removed++;
    continue; // Skip this line
  }

  cleaned.push(line);
}

content = cleaned.join('\n');
fs.writeFileSync(file, content);

console.log(`✅ Removed ${removed} invalid comment lines`);
console.log('📄 Migration cleaned');

