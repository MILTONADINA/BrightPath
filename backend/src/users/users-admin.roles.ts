import { UserRole } from '../auth/roles.decorator';

export interface UsersAdminPrincipal {
  sub: string;
  tenant_id?: string;
}

/** Roles admitted to organization-scoped user and role administration. */
export const USER_ADMIN_ROLES = [
  UserRole.ADMIN,
  UserRole.PRINCIPAL,
  UserRole.OWNER,
  UserRole.ORG_ADMIN,
] as const;

export const USER_DIRECTORY_ROLES = [
  UserRole.ADMIN,
  UserRole.TEACHER,
  UserRole.ORG_ADMIN,
] as const;
