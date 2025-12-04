import fs from 'fs';

const file = 'supabase/migrations/20240101000000_complete_schema.sql';
let content = fs.readFileSync(file, 'utf8');

console.log('🔧 COMPREHENSIVE MIGRATION FIX\n');
console.log('='.repeat(60));

let changes = 0;

// 1. Remove inline REFERENCES from CREATE TABLE statements
console.log('\n1. Removing inline REFERENCES from CREATE TABLE...');
const inlineRefPattern = /REFERENCES\s+\w+\(id\)(\s+ON\s+DELETE\s+(CASCADE|SET\s+NULL|RESTRICT))?/gi;
const beforeInline = (content.match(inlineRefPattern) || []).length;
content = content.replace(/,\s*(\w+)\s+(UUID|TEXT)\s+REFERENCES\s+\w+\(id\)(\s+ON\s+DELETE\s+(CASCADE|SET\s+NULL|RESTRICT))?/gi, (match, colName, colType) => {
  changes++;
  return `, ${colName} ${colType}`;
});
content = content.replace(/\s+(\w+)\s+(UUID|TEXT)\s+NOT\s+NULL\s+REFERENCES\s+\w+\(id\)(\s+ON\s+DELETE\s+(CASCADE|SET\s+NULL|RESTRICT))?/gi, (match, colName, colType) => {
  changes++;
  return ` ${colName} ${colType} NOT NULL`;
});
console.log(`   Removed ${beforeInline} inline REFERENCES`);

// 2. Fix TEXT foreign keys to UUID where they reference UUID primary keys
console.log('\n2. Fixing TEXT foreign keys to UUID...');
const textFkFixes = [
  { pattern: /program_id\s+TEXT(\s+NOT\s+NULL)?/gi, replacement: 'program_id UUID$1' },
  { pattern: /class_teacher_id\s+TEXT/gi, replacement: 'class_teacher_id UUID' },
  { pattern: /teacher_id\s+TEXT/gi, replacement: 'teacher_id UUID' },
  // Keep student_id as is if it's already UUID, but fix if it's TEXT
];

let textFixes = 0;
for (const fix of textFkFixes) {
  const matches = content.match(fix.pattern);
  if (matches) {
    content = content.replace(fix.pattern, fix.replacement);
    textFixes += matches.length;
    changes += matches.length;
  }
}
console.log(`   Fixed ${textFixes} TEXT foreign keys to UUID`);

// 3. Remove duplicate "COMPREHENSIVE ENHANCEMENTS" section if it exists
console.log('\n3. Checking for duplicate sections...');
const enhancementsMatch = content.match(/--\s*COMPREHENSIVE\s+ENHANCEMENTS/gi);
if (enhancementsMatch && enhancementsMatch.length > 1) {
  // Find the second occurrence and remove everything after it
  const sections = content.split(/--\s*COMPREHENSIVE\s+ENHANCEMENTS/gi);
  if (sections.length > 2) {
    content = sections[0] + '-- COMPREHENSIVE ENHANCEMENTS' + sections[1];
    changes++;
    console.log('   Removed duplicate COMPREHENSIVE ENHANCEMENTS section');
  }
}

fs.writeFileSync(file, content);

console.log(`\n✅ Total changes: ${changes}`);
console.log('📄 Migration file updated');
console.log('\n' + '='.repeat(60));
console.log('\n⚠️  NEXT STEPS:');
console.log('1. Verify all inline REFERENCES are removed');
console.log('2. Ensure all foreign keys are added at the end using ALTER TABLE');
console.log('3. Verify table creation order (no circular dependencies)');

