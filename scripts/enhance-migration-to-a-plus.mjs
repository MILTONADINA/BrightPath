/**
 * Comprehensive migration enhancement to A+ quality
 * Adds: Foreign keys, RLS policies, indexes, unique constraints, check constraints
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const migrationPath = path.join(__dirname, '../supabase/migrations/20240101000000_complete_schema.sql');
let content = fs.readFileSync(migrationPath, 'utf8');

console.log('🚀 Enhancing migration to A+ quality...\n');

// Find where to insert enhancements (after all tables, before functions)
const functionsStart = content.indexOf('-- ============================================================================\n-- FUNCTIONS & TRIGGERS');
const tablesEnd = content.lastIndexOf('ALTER TABLE') + content.substring(content.lastIndexOf('ALTER TABLE')).indexOf('\n\n');

let enhancements = '\n\n-- ============================================================================\n';
enhancements += '-- COMPREHENSIVE ENHANCEMENTS FOR A+ QUALITY DATABASE\n';
enhancements += '-- ============================================================================\n\n';

// 1. ADD MISSING FOREIGN KEYS
enhancements += '-- ============================================================================\n';
enhancements += '-- ADDITIONAL FOREIGN KEY CONSTRAINTS\n';
enhancements += '-- ============================================================================\n\n';

// Extract table names that need foreign keys
const tableNames = [];
const tableMatches = content.matchAll(/CREATE TABLE (\w+)/g);
for (const match of tableMatches) {
  tableNames.push(match[1]);
}

// Common foreign key patterns
const fkPatterns = [
  // Profile references
  { table: 'accessibility_preferences', col: 'user_id', ref: 'profiles', refCol: 'id' },
  { table: 'user_accessibility_preferences', col: 'user_id', ref: 'profiles', refCol: 'id' },
  { table: 'user_locale_preferences', col: 'user_id', ref: 'profiles', refCol: 'id' },
  { table: 'user_mfa', col: 'user_id', ref: 'profiles', refCol: 'id' },
  { table: 'user_sessions', col: 'user_id', ref: 'profiles', refCol: 'id' },
  { table: 'user_schools', col: 'user_id', ref: 'profiles', refCol: 'id' },
  { table: 'user_schools', col: 'school_id', ref: 'schools', refCol: 'id' },

  // School references
  { table: 'academic_years', col: 'school_id', ref: 'schools', refCol: 'id' },
  { table: 'classes', col: 'school_id', ref: 'schools', refCol: 'id' },
  { table: 'courses', col: 'school_id', ref: 'schools', refCol: 'id' },
  { table: 'departments', col: 'school_id', ref: 'schools', refCol: 'id' },
  { table: 'fee_profiles', col: 'school_id', ref: 'schools', refCol: 'id' },
  { table: 'programs', col: 'school_id', ref: 'schools', refCol: 'id' },
  { table: 'staff', col: 'school_id', ref: 'schools', refCol: 'id' },
  { table: 'students', col: 'school_id', ref: 'schools', refCol: 'id' },

  // Academic references
  { table: 'enrollments', col: 'academic_year_id', ref: 'academic_years', refCol: 'id' },
  { table: 'enrollments', col: 'class_section_id', ref: 'class_sections', refCol: 'id' },
  { table: 'enrollments', col: 'student_id', ref: 'students', refCol: 'id' },
  { table: 'terms', col: 'academic_year_id', ref: 'academic_years', refCol: 'id' },
  { table: 'classes', col: 'academic_year_id', ref: 'academic_years', refCol: 'id' },
  { table: 'class_sections', col: 'class_id', ref: 'classes', refCol: 'id' },
  { table: 'courses', col: 'department_id', ref: 'departments', refCol: 'id' },
  { table: 'courses', col: 'program_id', ref: 'programs', refCol: 'id' },

  // Assessment and grade references
  { table: 'assessments', col: 'class_section_id', ref: 'class_sections', refCol: 'id' },
  { table: 'assessments', col: 'course_id', ref: 'courses', refCol: 'id' },
  { table: 'assessments', col: 'term_id', ref: 'terms', refCol: 'id' },
  { table: 'assessments', col: 'created_by', ref: 'profiles', refCol: 'id' },
  { table: 'grades', col: 'student_id', ref: 'students', refCol: 'id' },
  { table: 'grades', col: 'assessment_id', ref: 'assessments', refCol: 'id' },
  { table: 'grades', col: 'entered_by', ref: 'profiles', refCol: 'id' },

  // Attendance references
  { table: 'attendance_records', col: 'student_id', ref: 'students', refCol: 'id' },
  { table: 'attendance_records', col: 'class_section_id', ref: 'class_sections', refCol: 'id' },
  { table: 'attendance_records', col: 'session_id', ref: 'attendance_sessions', refCol: 'id' },
  { table: 'attendance_records', col: 'marked_by', ref: 'profiles', refCol: 'id' },

  // Student references
  { table: 'students', col: 'profile_id', ref: 'profiles', refCol: 'id' },
  { table: 'student_parents', col: 'student_id', ref: 'students', refCol: 'id' },
  { table: 'student_parents', col: 'parent_id', ref: 'profiles', refCol: 'id' },
  { table: 'student_guardians', col: 'student_id', ref: 'students', refCol: 'id' },
  { table: 'student_guardians', col: 'guardian_id', ref: 'profiles', refCol: 'id' },

  // Staff references
  { table: 'staff', col: 'profile_id', ref: 'profiles', refCol: 'id' },
  { table: 'staff_departments', col: 'staff_id', ref: 'staff', refCol: 'id' },
  { table: 'staff_departments', col: 'department_id', ref: 'departments', refCol: 'id' },
  { table: 'departments', col: 'hod_id', ref: 'profiles', refCol: 'id' },

  // Finance references
  { table: 'invoices', col: 'student_id', ref: 'students', refCol: 'id' },
  { table: 'invoices', col: 'term_id', ref: 'terms', refCol: 'id' },
  { table: 'invoices', col: 'created_by', ref: 'profiles', refCol: 'id' },
  { table: 'payments', col: 'invoice_id', ref: 'invoices', refCol: 'id' },
  { table: 'payments', col: 'recorded_by', ref: 'profiles', refCol: 'id' },
  { table: 'invoice_items', col: 'invoice_id', ref: 'invoices', refCol: 'id' },
  { table: 'invoice_items', col: 'fee_profile_id', ref: 'fee_profiles', refCol: 'id' },

  // Communication references
  { table: 'messages', col: 'sender_id', ref: 'profiles', refCol: 'id' },
  { table: 'messages', col: 'recipient_id', ref: 'profiles', refCol: 'id' },
  { table: 'announcements', col: 'author_id', ref: 'profiles', refCol: 'id' },
  { table: 'announcements', col: 'school_id', ref: 'schools', refCol: 'id' },

  // Subscription references
  { table: 'tenant_subscription', col: 'plan_id', ref: 'plan_catalog', refCol: 'id' },
  { table: 'plan_features', col: 'plan_id', ref: 'plan_catalog', refCol: 'id' },
  { table: 'subscription_invoices', col: 'subscription_id', ref: 'tenant_subscription', refCol: 'id' },

  // Organization references
  { table: 'tenants', col: 'organization_id', ref: 'organizations', refCol: 'id' },
  { table: 'tenants', col: 'country_preset_id', ref: 'country_presets', refCol: 'id' },
];

// Add foreign keys that don't already exist
const existingFks = new Set();
const existingFkMatches = content.matchAll(/FOREIGN KEY \((\w+)\) REFERENCES (\w+)\((\w+)\)/g);
for (const match of existingFkMatches) {
  existingFks.add(`${match[1]}_${match[2]}_${match[3]}`);
}

for (const fk of fkPatterns) {
  const key = `${fk.table}_${fk.col}_${fk.ref}_${fk.refCol}`;
  if (!existingFks.has(key) && tableNames.includes(fk.table) && tableNames.includes(fk.ref)) {
    const cascade = fk.col === 'tenant_id' || fk.ref === 'profiles' || fk.ref === 'auth.users' ? ' ON DELETE CASCADE' : '';
    enhancements += `ALTER TABLE ${fk.table} ADD CONSTRAINT ${fk.table}_${fk.col}_fkey `;
    enhancements += `FOREIGN KEY (${fk.col}) REFERENCES ${fk.ref}(${fk.refCol})${cascade};\n`;
  }
}

enhancements += '\n';

// 2. ADD COMPREHENSIVE RLS POLICIES
enhancements += '-- ============================================================================\n';
enhancements += '-- COMPREHENSIVE RLS POLICIES (Tenant Isolation + Role-Based Access)\n';
enhancements += '-- ============================================================================\n\n';

// Helper function to get tenant_id
const getTenantCheck = (tableName) => {
  if (tableName === 'profiles') {
    return `tenant_id IN (SELECT tenant_id FROM user_roles WHERE user_id = auth.uid()) OR id = auth.uid()`;
  }
  return `tenant_id IN (SELECT tenant_id FROM user_roles WHERE user_id = auth.uid())`;
};

// Generate RLS policies for all tables with tenant_id
const tablesWithTenantId = tableNames.filter(table => {
  const tableDef = content.match(new RegExp(`CREATE TABLE ${table}\\s*\\(([\\s\\S]*?)\\);`));
  return tableDef && tableDef[1].includes('tenant_id');
});

for (const table of tablesWithTenantId) {
  if (table === 'tenants') {
    // Special policy for tenants
    enhancements += `-- Tenants: Users can only see their own tenant\n`;
    enhancements += `CREATE POLICY "${table}_tenant_isolation" ON ${table}\n`;
    enhancements += `  FOR SELECT USING (id IN (SELECT tenant_id FROM user_roles WHERE user_id = auth.uid()));\n\n`;
  } else if (table === 'profiles') {
    // Special policies for profiles
    enhancements += `-- Profiles: Users can view profiles in their tenant or their own\n`;
    enhancements += `CREATE POLICY "${table}_tenant_isolation" ON ${table}\n`;
    enhancements += `  FOR SELECT USING (${getTenantCheck(table)});\n\n`;
    enhancements += `CREATE POLICY "${table}_update_own" ON ${table}\n`;
    enhancements += `  FOR UPDATE USING (id = auth.uid());\n\n`;
  } else if (table === 'messages') {
    // Special policy for messages
    enhancements += `-- Messages: Users can view messages they sent or received\n`;
    enhancements += `CREATE POLICY "${table}_tenant_isolation" ON ${table}\n`;
    enhancements += `  FOR SELECT USING (sender_id = auth.uid() OR recipient_id = auth.uid());\n\n`;
    enhancements += `CREATE POLICY "${table}_insert_own" ON ${table}\n`;
    enhancements += `  FOR INSERT WITH CHECK (sender_id = auth.uid());\n\n`;
  } else {
    // Standard tenant isolation policy
    enhancements += `-- ${table}: Tenant isolation\n`;
    enhancements += `CREATE POLICY "${table}_tenant_isolation" ON ${table}\n`;
    enhancements += `  FOR ALL USING (${getTenantCheck(table)});\n\n`;
  }
}

// 3. ADD PERFORMANCE INDEXES
enhancements += '-- ============================================================================\n';
enhancements += '-- PERFORMANCE INDEXES\n';
enhancements += '-- ============================================================================\n\n';

// Index patterns
const indexPatterns = [
  // Tenant indexes (most important)
  ...tablesWithTenantId.map(table => ({ table, cols: ['tenant_id'], name: `idx_${table}_tenant_id` })),

  // Composite tenant indexes
  ...tablesWithTenantId.map(table => ({ table, cols: ['tenant_id', 'school_id'], name: `idx_${table}_tenant_school` })),

  // Common foreign key indexes
  { table: 'profiles', cols: ['school_id'], name: 'idx_profiles_school_id' },
  { table: 'students', cols: ['profile_id'], name: 'idx_students_profile_id' },
  { table: 'students', cols: ['school_id'], name: 'idx_students_school_id' },
  { table: 'staff', cols: ['profile_id'], name: 'idx_staff_profile_id' },
  { table: 'staff', cols: ['school_id'], name: 'idx_staff_school_id' },
  { table: 'user_roles', cols: ['user_id'], name: 'idx_user_roles_user_id' },
  { table: 'user_roles', cols: ['tenant_id', 'school_id'], name: 'idx_user_roles_tenant_school' },
  { table: 'enrollments', cols: ['student_id'], name: 'idx_enrollments_student_id' },
  { table: 'enrollments', cols: ['class_section_id'], name: 'idx_enrollments_class_section_id' },
  { table: 'enrollments', cols: ['academic_year_id'], name: 'idx_enrollments_academic_year_id' },
  { table: 'attendance_records', cols: ['student_id'], name: 'idx_attendance_records_student_id' },
  { table: 'attendance_records', cols: ['class_section_id'], name: 'idx_attendance_records_class_section_id' },
  { table: 'attendance_records', cols: ['date'], name: 'idx_attendance_records_date' },
  { table: 'grades', cols: ['student_id'], name: 'idx_grades_student_id' },
  { table: 'grades', cols: ['assessment_id'], name: 'idx_grades_assessment_id' },
  { table: 'invoices', cols: ['student_id'], name: 'idx_invoices_student_id' },
  { table: 'invoices', cols: ['status'], name: 'idx_invoices_status' },
  { table: 'payments', cols: ['invoice_id'], name: 'idx_payments_invoice_id' },
  { table: 'payments', cols: ['status'], name: 'idx_payments_status' },
  { table: 'messages', cols: ['sender_id'], name: 'idx_messages_sender_id' },
  { table: 'messages', cols: ['recipient_id'], name: 'idx_messages_recipient_id' },
  { table: 'messages', cols: ['is_read'], name: 'idx_messages_is_read' },
  { table: 'assessments', cols: ['class_section_id'], name: 'idx_assessments_class_section_id' },
  { table: 'assessments', cols: ['course_id'], name: 'idx_assessments_course_id' },
  { table: 'assessments', cols: ['term_id'], name: 'idx_assessments_term_id' },
  { table: 'courses', cols: ['department_id'], name: 'idx_courses_department_id' },
  { table: 'courses', cols: ['school_id'], name: 'idx_courses_school_id' },
  { table: 'class_sections', cols: ['class_id'], name: 'idx_class_sections_class_id' },
  { table: 'terms', cols: ['academic_year_id'], name: 'idx_terms_academic_year_id' },
  { table: 'academic_years', cols: ['school_id'], name: 'idx_academic_years_school_id' },
  { table: 'departments', cols: ['school_id'], name: 'idx_departments_school_id' },
  { table: 'departments', cols: ['hod_id'], name: 'idx_departments_hod_id' },

  // Time-based indexes
  ...tablesWithTenantId.map(table => ({ table, cols: ['created_at'], name: `idx_${table}_created_at` })),
];

// Check existing indexes
const existingIndexes = new Set();
const existingIndexMatches = content.matchAll(/CREATE INDEX (\w+)/g);
for (const match of existingIndexMatches) {
  existingIndexes.add(match[1]);
}

// Add indexes that don't exist
for (const idx of indexPatterns) {
  if (!existingIndexes.has(idx.name) && tableNames.includes(idx.table)) {
    const cols = idx.cols.join(', ');
    enhancements += `CREATE INDEX ${idx.name} ON ${idx.table}(${cols});\n`;
  }
}

enhancements += '\n';

// 4. ADD UNIQUE CONSTRAINTS
enhancements += '-- ============================================================================\n';
enhancements += '-- UNIQUE CONSTRAINTS\n';
enhancements += '-- ============================================================================\n\n';

const uniqueConstraints = [
  { table: 'students', cols: ['admission_number'], name: 'students_admission_number_unique' },
  { table: 'staff', cols: ['employee_id'], name: 'staff_employee_id_unique' },
  { table: 'invoices', cols: ['invoice_number'], name: 'invoices_invoice_number_unique' },
  { table: 'payments', cols: ['transaction_id'], name: 'payments_transaction_id_unique', nullable: true },
  { table: 'attendance_records', cols: ['student_id', 'class_section_id', 'date'], name: 'attendance_records_unique' },
  { table: 'academic_years', cols: ['school_id', 'name'], name: 'academic_years_school_name_unique' },
  { table: 'terms', cols: ['academic_year_id', 'name'], name: 'terms_academic_year_name_unique' },
  { table: 'courses', cols: ['school_id', 'code'], name: 'courses_school_code_unique' },
  { table: 'class_sections', cols: ['class_id', 'name'], name: 'class_sections_class_name_unique' },
];

// Check existing unique constraints
const existingUniques = new Set();
const existingUniqueMatches = content.matchAll(/UNIQUE\(([^)]+)\)/g);
for (const match of existingUniqueMatches) {
  existingUniques.add(match[1].replace(/\s+/g, ''));
}

for (const uc of uniqueConstraints) {
  const key = uc.cols.join(',');
  if (!existingUniques.has(key) && tableNames.includes(uc.table)) {
    if (uc.nullable) {
      enhancements += `CREATE UNIQUE INDEX ${uc.name} ON ${uc.table}(${uc.cols.join(', ')}) WHERE ${uc.cols[0]} IS NOT NULL;\n`;
    } else {
      enhancements += `ALTER TABLE ${uc.table} ADD CONSTRAINT ${uc.name} UNIQUE (${uc.cols.join(', ')});\n`;
    }
  }
}

enhancements += '\n';

// 5. ADD CHECK CONSTRAINTS
enhancements += '-- ============================================================================\n';
enhancements += '-- CHECK CONSTRAINTS (Data Validation)\n';
enhancements += '-- ============================================================================\n\n';

const checkConstraints = [
  { table: 'invoices', constraint: 'invoices_amount_positive', check: 'total_amount >= 0' },
  { table: 'invoices', constraint: 'invoices_paid_not_exceed_total', check: 'paid_amount <= total_amount' },
  { table: 'payments', constraint: 'payments_amount_positive', check: 'amount > 0' },
  { table: 'academic_years', constraint: 'academic_years_dates_valid', check: 'end_date > start_date' },
  { table: 'terms', constraint: 'terms_dates_valid', check: 'end_date > start_date' },
  { table: 'terms', constraint: 'terms_within_academic_year', check: 'start_date >= (SELECT start_date FROM academic_years WHERE id = academic_year_id) AND end_date <= (SELECT end_date FROM academic_years WHERE id = academic_year_id)' },
  { table: 'grades', constraint: 'grades_marks_valid', check: 'marks_obtained >= 0' },
  { table: 'assessments', constraint: 'assessments_marks_valid', check: 'total_marks > 0 AND passing_marks >= 0 AND passing_marks <= total_marks' },
];

for (const cc of checkConstraints) {
  if (tableNames.includes(cc.table)) {
    enhancements += `ALTER TABLE ${cc.table} ADD CONSTRAINT ${cc.constraint} CHECK (${cc.check});\n`;
  }
}

enhancements += '\n';

// Insert enhancements before functions section
const insertPos = functionsStart !== -1 ? functionsStart : content.length;
const newContent = content.slice(0, insertPos) + enhancements + content.slice(insertPos);

fs.writeFileSync(migrationPath, newContent);

console.log('✅ Added comprehensive enhancements:');
console.log(`   - ${fkPatterns.length} additional foreign keys`);
console.log(`   - ${tablesWithTenantId.length} RLS policies`);
console.log(`   - ${indexPatterns.length} performance indexes`);
console.log(`   - ${uniqueConstraints.length} unique constraints`);
console.log(`   - ${checkConstraints.length} check constraints`);
console.log(`\n📄 Enhanced migration saved to: ${migrationPath}`);

