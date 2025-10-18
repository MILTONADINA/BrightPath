/**
 * RBAC Role Constants - Single Source of Truth
 * Synchronized with database enum: app_role
 */

export const APP_ROLES = {
  VENDOR: 'vendor',
  PLATFORM_ADMIN: 'platform_admin',
  OWNER: 'owner',
  ADMIN: 'admin',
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
