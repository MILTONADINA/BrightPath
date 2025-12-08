/**
 * RBAC Role Constants - Single Source of Truth
 * Synchronized with database enum: app_role
 */

export const APP_ROLES = {
  VENDOR: 'vendor',
  PLATFORM_ADMIN: 'platform_admin',
  OWNER: 'owner',
  ORG_ADMIN: 'org_admin', // Organization-level admin (for school groups)
  ADMIN: 'admin',
  SCHOOL_ADMIN: 'school_admin',
  PRINCIPAL: 'principal',
  EXAM_OFFICER: 'exam_officer',
  FINANCE: 'finance',
  HOD: 'hod',
  TEACHER: 'teacher',
  PARENT: 'parent',
  STUDENT: 'student',
} as const;

export type AppRole = typeof APP_ROLES[keyof typeof APP_ROLES];

/**
 * Validate if a string is a valid app role
 */
export function isValidRole(role: string): role is AppRole {
  return Object.values(APP_ROLES).includes(role as AppRole);
}

/**
 * Assert a role is valid, throwing if not
 * Use in security-critical contexts to fail closed
 */
export function assertValidRole(role: string): asserts role is AppRole {
  if (!isValidRole(role)) {
    throw new Error(`Invalid role: ${role}. Must be one of: ${Object.values(APP_ROLES).join(', ')}`);
  }
}

/**
 * Get all valid roles
 */
export function getAllRoles(): AppRole[] {
  return Object.values(APP_ROLES);
}

/**
 * Role Hierarchy - Single Source of Truth
 * Higher numbers = more privileges
 * Used for permission checks and role comparisons
 */
export const ROLE_HIERARCHY: Record<string, number> = {
  vendor: 1000,           // Platform vendor (highest)
  platform_admin: 900,   // Platform management
  owner: 800,            // Tenant owner
  org_admin: 750,        // Organization-level admin (school groups)
  admin: 700,            // School admin
  school_admin: 700,     // Alias for admin
  principal: 600,        // School principal
  exam_officer: 500,     // Exam management
  hod: 500,              // Head of department (same level as exam_officer)
  finance: 400,          // Finance officer
  teacher: 300,          // Teacher
  parent: 200,           // Parent
  student: 100,          // Student (lowest)
} as const;

export const PERMISSIONS: Record<string, string[]> = {
  platform_admin: ["manage_tenants", "manage_subscriptions", "manage_platform_settings", "view_all_data", "manage_feature_flags", "impersonate_users", "view_audit_logs"],
  vendor: ["view_subscription_metrics", "view_financial_reports", "export_financial_data"], // NO school data access
  owner: ["manage_network", "view_organization_analytics", "manage_schools", "assign_principals", "manage_org_billing"],
  principal: ["view_schools", "manage_academic_years", "manage_programs", "view_students", "release_grades", "view_analytics", "send_communications"],
  exam_officer: ["manage_assessments", "verify_grades_exam", "view_grades", "view_students", "view_academic_setup", "view_analytics"],
  hod: ["verify_grades_hod", "manage_department_data", "view_staff", "view_grades", "view_academic_setup", "department_communications"],
  finance: ["manage_fee_profiles", "create_invoices", "record_payments", "view_financial_data", "view_students"],
  teacher: ["mark_attendance", "enter_grades", "create_assessments", "manage_courses", "view_students", "view_timetable", "send_communications", "view_limited_analytics"],
  parent: ["view_own_student_data", "view_own_grades", "view_own_attendance", "view_own_fees", "view_communications", "limited_communication"],
  student: ["view_own_student_data", "view_own_grades", "view_own_attendance", "view_own_fees", "view_timetable", "view_communications"],
};
