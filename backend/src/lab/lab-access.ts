import { UserRole } from '../auth/roles.decorator';

/** Lab-scoped operators; this deliberately grants no teacher powers elsewhere. */
export const LAB_OPERATOR_ROLES = [
  UserRole.ADMIN,
  UserRole.PRINCIPAL,
  UserRole.TEACHER,
  UserRole.LAB_TECHNICIAN,
  UserRole.TECHNICIAN,
] as const;

export const LAB_INVENTORY_MANAGER_ROLES = [
  UserRole.ADMIN,
  UserRole.PRINCIPAL,
  UserRole.LAB_TECHNICIAN,
  UserRole.TECHNICIAN,
] as const;
