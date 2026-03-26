/**
 * Permissions and role management utilities
 * 
 * CANONICAL SOURCE: src/lib/rbac-constants.ts
 * This file re-exports from the canonical RBAC system for backward compatibility.
 * All new code should import directly from '@/lib/rbac-constants'.
 */

// Re-export canonical types and constants
export { APP_ROLES, ROLE_HIERARCHY, PERMISSIONS, isValidRole, assertValidRole, getAllRoles } from './rbac-constants';
export type { AppRole } from './rbac-constants';

// Legacy Permission type — kept for backward compatibility
// New code should use the PERMISSIONS map from rbac-constants instead.
export type Permission =
  | "view_students"
  | "manage_students"
  | "view_grades"
  | "manage_grades"
  | "view_fees"
  | "manage_fees"
  | "view_attendance"
  | "mark_attendance"
  | "manage_staff"
  | "view_analytics"
  | "manage_timetable"
  | "send_communications"
  | "manage_library"
  | "manage_exams"
  | "manage_system_settings"
  | "request_principal_transfer"
  | "approve_principal_transfer"
  // Canonical permissions from rbac-constants
  | "manage_tenants"
  | "manage_subscriptions"
  | "manage_platform_settings"
  | "view_all_data"
  | "manage_feature_flags"
  | "impersonate_users"
  | "view_audit_logs"
  | "view_subscription_metrics"
  | "view_financial_reports"
  | "export_financial_data"
  | "manage_network"
  | "view_organization_analytics"
  | "manage_schools"
  | "assign_principals"
  | "manage_org_billing"
  | "view_schools"
  | "manage_academic_years"
  | "manage_programs"
  | "release_grades"
  | "manage_assessments"
  | "verify_grades_exam"
  | "view_academic_setup"
  | "verify_grades_hod"
  | "manage_department_data"
  | "view_staff"
  | "department_communications"
  | "manage_fee_profiles"
  | "create_invoices"
  | "record_payments"
  | "view_financial_data"
  | "enter_grades"
  | "create_assessments"
  | "manage_courses"
  | "view_timetable"
  | "view_limited_analytics"
  | "view_reports"
  | "view_own_student_data"
  | "view_own_grades"
  | "view_own_attendance"
  | "view_own_fees"
  | "view_communications"
  | "limited_communication";

import { PERMISSIONS } from './rbac-constants';

/**
 * Check if a role has a specific permission
 * Delegates to the canonical PERMISSIONS map in rbac-constants
 */
export function hasPermission(role: string, permission: Permission): boolean {
  const rolePermissions = PERMISSIONS[role];
  if (!rolePermissions) return false;
  return rolePermissions.includes(permission);
}

/**
 * Check if any of the user's roles has a specific permission
 */
export function hasAnyPermission(roles: string[], permission: Permission): boolean {
  return roles.some((role) => hasPermission(role, permission));
}

/**
 * Get all permissions for a role
 */
export function getRolePermissions(role: string): string[] {
  return PERMISSIONS[role] || [];
}

/**
 * Get combined permissions for multiple roles
 */
export function getCombinedPermissions(roles: string[]): string[] {
  const combined = new Set<string>();
  for (const role of roles) {
    const perms = PERMISSIONS[role];
    if (perms) {
      perms.forEach(p => combined.add(p));
    }
  }
  return Array.from(combined);
}
