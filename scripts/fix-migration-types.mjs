/**
 * Fix migration type issues comprehensively
 * Converts TEXT to proper types (UUID, TIMESTAMPTZ, DATE)
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const migrationPath = path.join(__dirname, '../supabase/migrations/20240101000000_complete_schema.sql');
let content = fs.readFileSync(migrationPath, 'utf8');

console.log('🔧 Fixing migration types...\n');

let fixes = 0;

// 1. Fix ID columns - should be UUID PRIMARY KEY DEFAULT uuid_generate_v4()
// Pattern: id TEXT, -> id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
// Special case: profiles.id should reference auth.users
content = content.replace(/\s+id TEXT([,\s\)])/g, (match, suffix) => {
  fixes++;
  return `  id UUID PRIMARY KEY DEFAULT uuid_generate_v4()${suffix}`;
});

// Special fix for profiles.id - should reference auth.users
content = content.replace(
  /CREATE TABLE profiles\s*\(([\s\S]*?)\);/,
  (match, tableDef) => {
    // Replace id UUID PRIMARY KEY with id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE
    const fixedDef = tableDef.replace(
      /\s+id UUID PRIMARY KEY DEFAULT uuid_generate_v4()/,
      '  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE'
    );
    return `CREATE TABLE profiles (${fixedDef});`;
  }
);

// 2. Fix foreign key ID columns - should be UUID
// Pattern: _id TEXT -> _id UUID
const fkPatterns = [
  'tenant_id', 'school_id', 'user_id', 'profile_id', 'student_id', 'staff_id',
  'class_id', 'section_id', 'course_id', 'department_id', 'academic_year_id',
  'term_id', 'assessment_id', 'invoice_id', 'payment_id', 'parent_id',
  'organization_id', 'plan_id', 'feature_id', 'sender_id', 'recipient_id',
  'author_id', 'created_by', 'updated_by', 'marked_by', 'entered_by',
  'verified_by', 'recorded_by', 'hod_id', 'country_preset_id'
];

fkPatterns.forEach(pattern => {
  const regex = new RegExp(`\\s+${pattern}\\s+TEXT`, 'g');
  const matches = content.match(regex);
  if (matches) {
    content = content.replace(regex, ` ${pattern} UUID`);
    fixes += matches.length;
  }
});

// 3. Fix date/timestamp fields
const dateFields = [
  'created_at', 'updated_at', 'start_date', 'end_date', 'date_of_birth',
  'graduation_date', 'due_date', 'enrollment_date', 'hire_date', 'admission_date',
  'check_in_time', 'check_out_time', 'date', 'expires_at', 'verified_at',
  'current_period_start', 'current_period_end', 'last_login', 'last_sync'
];

dateFields.forEach(field => {
  // created_at/updated_at should be TIMESTAMPTZ
  if (field === 'created_at' || field === 'updated_at') {
    const regex = new RegExp(`\\s+${field}\\s+TEXT(\\s+NOT NULL)?`, 'g');
    const matches = content.match(regex);
    if (matches) {
      content = content.replace(regex, (match, notNull) => {
        return ` ${field} TIMESTAMPTZ DEFAULT NOW()${notNull || ''}`;
      });
      fixes += matches.length;
    }
  } else {
    // Other dates should be DATE or TIMESTAMPTZ based on context
    const regex = new RegExp(`\\s+${field}\\s+TEXT(\\s+NOT NULL)?`, 'g');
    const matches = content.match(regex);
    if (matches) {
      // For time fields, use TIMESTAMPTZ, otherwise DATE
      const isTimeField = field.includes('time') || field.includes('_at');
      const sqlType = isTimeField ? 'TIMESTAMPTZ' : 'DATE';
      content = content.replace(regex, (match, notNull) => {
        return ` ${field} ${sqlType}${notNull || ''}`;
      });
      fixes += matches.length;
    }
  }
});

// 4. Fix tenant_id foreign keys - ensure they reference UUID
content = content.replace(
  /FOREIGN KEY \(tenant_id\) REFERENCES tenants\(id\)/g,
  'FOREIGN KEY (tenant_id) REFERENCES tenants(id)'
);

// 5. Ensure tenants table is created before profiles
// Extract tenants table definition
const tenantsMatch = content.match(/-- Table: tenants\s*CREATE TABLE tenants\s*\(([\s\S]*?)\);/);
const profilesMatch = content.match(/-- Table: profiles\s*CREATE TABLE profiles\s*\(([\s\S]*?)\);/);

if (tenantsMatch && profilesMatch) {
  const tenantsPos = content.indexOf('-- Table: tenants');
  const profilesPos = content.indexOf('-- Table: profiles');

  if (tenantsPos > profilesPos) {
    console.log('⚠️  Reordering: Moving tenants table before profiles...');
    // Extract both sections
    const tenantsSection = content.substring(tenantsMatch.index, content.indexOf('-- Table:', tenantsMatch.index + 1) || content.length);
    const profilesSection = content.substring(profilesMatch.index, content.indexOf('-- Table:', profilesMatch.index + 1) || content.length);

    // Remove both from content
    content = content.replace(tenantsSection, '');
    content = content.replace(profilesSection, '');

    // Insert tenants before profiles
    const insertPos = content.indexOf('-- Table: profiles');
    content = content.slice(0, insertPos) + tenantsSection + '\n\n' + profilesSection + content.slice(insertPos);
    fixes++;
  }
}

// Write fixed content
fs.writeFileSync(migrationPath, content);

console.log(`✅ Fixed ${fixes} type issues`);
console.log(`📄 Updated migration: ${migrationPath}`);

