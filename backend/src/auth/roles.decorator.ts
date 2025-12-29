import { SetMetadata } from '@nestjs/common';

/**
 * User roles matching the frontend RBAC system
 * @see src/lib/rbac-constants.ts in frontend
 */
export enum UserRole {
  PLATFORM_ADMIN = 'platform_admin',
  OWNER = 'owner',
  SCHOOL_ADMIN = 'school_admin',
  ADMIN = 'admin',
  PRINCIPAL = 'principal',
  HOD = 'hod',
  EXAM_OFFICER = 'exam_officer',
  FINANCE = 'finance',
  TEACHER = 'teacher',
  LIBRARIAN = 'librarian',
  STUDENT = 'student',
  PARENT = 'parent',
  // Legacy alias - use FINANCE instead
  // ACCOUNTANT = 'finance', // Removed: duplicate of FINANCE
}

export const ROLES_KEY = 'roles';

/**
 * Decorator to specify required roles for a route
 * 
 * @example
 * @Roles(UserRole.ADMIN, UserRole.TEACHER)
 * @Get('students')
 * getStudents() { ... }
 */
export const Roles = (...roles: UserRole[]) => SetMetadata(ROLES_KEY, roles);
