import { SetMetadata } from '@nestjs/common';
import { APP_ROLES, type AppRole } from './app-roles';

/**
 * Re-export APP_ROLES as UserRole for backward compatibility
 * Controllers can use either UserRole.ADMIN or APP_ROLES.ADMIN
 *
 * @see app-roles.ts for the complete role definitions
 */
export const UserRole = APP_ROLES;

/** Canonical bursar variants; route owners opt in explicitly to avoid widening. */
export const BURSAR_ROLES = [
  APP_ROLES.BURSAR,
  APP_ROLES.UNIVERSITY_BURSAR,
] as const;

/**
 * Type alias for backward compatibility
 */
export type UserRoleType = AppRole;

export const ROLES_KEY = 'roles';

/**
 * Decorator to specify required roles for a route
 *
 * @example
 * @Roles(UserRole.ADMIN, UserRole.TEACHER)
 * @Get('students')
 * getStudents() { ... }
 */
export const Roles = (...roles: AppRole[]) => SetMetadata(ROLES_KEY, roles);
