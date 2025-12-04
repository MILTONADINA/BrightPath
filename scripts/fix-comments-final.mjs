import fs from 'fs';

const file = 'supabase/migrations/20240101000000_complete_schema.sql';
let content = fs.readFileSync(file, 'utf8');

// Fix all lines matching pattern: table_name: Tenant isolation (without --)
content = content.replace(/^([a-z_]+): Tenant isolation$/gm, '-- $1: Tenant isolation');
content = content.replace(/^([a-z_]+): Users can/gm, '-- $1: Users can');
content = content.replace(/^([a-z_]+): Role-based/gm, '-- $1: Role-based');

fs.writeFileSync(file, content);
console.log('✅ Fixed all comment prefixes');

