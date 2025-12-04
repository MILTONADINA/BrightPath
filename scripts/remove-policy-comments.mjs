import fs from 'fs';

const file = 'supabase/migrations/20240101000000_complete_schema.sql';
let content = fs.readFileSync(file, 'utf8');

// Remove all comment lines before CREATE POLICY
content = content.replace(/^-- [a-z_]+: (Tenant isolation|Users can|Role-based)\r?\n/gm, '');

fs.writeFileSync(file, content);
console.log('✅ Removed all policy comment lines');

