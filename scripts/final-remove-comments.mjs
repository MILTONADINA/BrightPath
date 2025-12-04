import fs from 'fs';

const file = 'supabase/migrations/20240101000000_complete_schema.sql';
let content = fs.readFileSync(file, 'utf8');

// Count before
const before = (content.match(/^-- [a-z_]+: (Tenant isolation|Users can|Role-based)$/gm) || []).length;
console.log(`Found ${before} comment lines to remove`);

// Remove all comment lines matching the pattern (with newline)
content = content.replace(/^-- [a-z_]+: (Tenant isolation|Users can|Role-based)$\r?\n/gm, '');

// Count after
const after = (content.match(/^-- [a-z_]+: (Tenant isolation|Users can|Role-based)$/gm) || []).length;

fs.writeFileSync(file, content);

console.log(`✅ Removed ${before - after} comment lines`);
console.log(`📄 ${after} remaining (if any)`);

