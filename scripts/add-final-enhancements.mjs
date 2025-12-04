/**
 * Add final enhancements: updated_at triggers, additional constraints
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const migrationPath = path.join(__dirname, '../supabase/migrations/20240101000000_complete_schema.sql');
let content = fs.readFileSync(migrationPath, 'utf8');

console.log('🔧 Adding final enhancements...\n');

// Find functions section
const functionsStart = content.indexOf('-- ============================================================================\n-- FUNCTIONS & TRIGGERS');

// Add updated_at triggers for all tables that have updated_at column
const tableNames = [];
const tableMatches = content.matchAll(/CREATE TABLE (\w+)/g);
for (const match of tableMatches) {
  tableNames.push(match[1]);
}

let triggers = '\n-- Apply updated_at triggers to all tables with updated_at column\n';
const tablesWithUpdatedAt = [];

for (const table of tableNames) {
  const tableDef = content.match(new RegExp(`CREATE TABLE ${table}\\s*\\(([\\s\\S]*?)\\);`));
  if (tableDef && tableDef[1].includes('updated_at')) {
    tablesWithUpdatedAt.push(table);
    // Check if trigger already exists
    if (!content.includes(`update_${table}_updated_at`)) {
      triggers += `CREATE TRIGGER update_${table}_updated_at BEFORE UPDATE ON ${table}\n`;
      triggers += `  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();\n\n`;
    }
  }
}

// Insert triggers before functions section
if (functionsStart !== -1) {
  content = content.slice(0, functionsStart) + triggers + content.slice(functionsStart);
  fs.writeFileSync(migrationPath, content);
  console.log(`✅ Added updated_at triggers for ${tablesWithUpdatedAt.length} tables`);
} else {
  console.log('⚠️  Could not find functions section to insert triggers');
}

// Add additional unique constraints for common patterns
let additionalConstraints = '\n-- Additional unique constraints\n';

const moreUniques = [
  { table: 'user_roles', cols: ['user_id', 'tenant_id', 'school_id', 'role'], name: 'user_roles_unique', exists: false },
  { table: 'enrollments', cols: ['student_id', 'class_section_id', 'academic_year_id'], name: 'enrollments_unique', exists: false },
];

// Check if constraints already exist
for (const uc of moreUniques) {
  const key = uc.cols.join(',');
  if (!content.includes(`UNIQUE (${key})`) && !content.includes(`${uc.name}`)) {
    additionalConstraints += `-- ALTER TABLE ${uc.table} ADD CONSTRAINT ${uc.name} UNIQUE (${uc.cols.join(', ')});\n`;
  }
}

console.log('✅ Final enhancements complete');

