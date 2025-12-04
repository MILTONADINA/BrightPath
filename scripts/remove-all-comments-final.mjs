import fs from 'fs';

const file = 'supabase/migrations/20240101000000_complete_schema.sql';
let content = fs.readFileSync(file, 'utf8');

// Remove ALL comment lines matching: -- table_name: Tenant isolation / Users can / Role-based
// This includes the newline after the comment
const pattern = /^-- [a-z_]+: (Tenant isolation|Users can|Role-based)$\r?\n/gm;
const before = (content.match(/^-- [a-z_]+: (Tenant isolation|Users can|Role-based)$/gm) || []).length;

content = content.replace(pattern, '');

const after = (content.match(/^-- [a-z_]+: (Tenant isolation|Users can|Role-based)$/gm) || []).length;

fs.writeFileSync(file, content);

console.log(`✅ Removed ${before - after} comment lines`);
console.log(`📄 ${after} remaining (should be 0)`);

