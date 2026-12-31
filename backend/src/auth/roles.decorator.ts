import { SetMetadata } from '@nestjs/common';
import { APP_ROLES, type AppRole } from './app-roles';

/**
 * Re-export APP_ROLES as UserRole for backward compatibility
 * Controllers can use either UserRole.ADMIN or APP_ROLES.ADMIN
 *
 * @see app-roles.ts for the complete role definitions
 */
export const UserRole = APP_ROLES;

/**
 * Type alias for backward compatibility
 */
export type UserRoleType = AppRole;

export const ROLES_KEY = 'roles';

/** A grant-only handler has no role fallback. Its duty check still applies. */
export const PLATFORM_GRANT_ONLY = Symbol('platform-grant-only');
export const RequiresPlatformOperatorGrant = (): MethodDecorator =>
  SetMetadata(PLATFORM_GRANT_ONLY, true);

export const TENANT_OWNER_ONLY = Symbol('tenant-owner-only');
export const RequiresRecordedTenantOwner = (): MethodDecorator =>
  SetMetadata(TENANT_OWNER_ONLY, true);

/**
 * Decorator to specify required roles for a route
 *
 * @example
 * @Roles(UserRole.ADMIN, UserRole.TEACHER)
 * @Get('students')
 * getStudents() { ... }
 */
export const Roles = (...roles: AppRole[]) => SetMetadata(ROLES_KEY, roles);
