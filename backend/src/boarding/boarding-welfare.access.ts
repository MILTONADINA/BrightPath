import { UserRole } from '../auth/roles.decorator';

/** Read access required by the routed Matron dashboard. */
export const BOARDING_WELFARE_READ_ROLES = [
  UserRole.ADMIN,
  UserRole.PRINCIPAL,
  UserRole.TEACHER,
  UserRole.MATRON,
] as const;

/** Confidential welfare support: a purpose-limited professional audience only (BP-BOARDING-WELFARE-001). */
export const BOARDING_WELFARE_AUDIENCE_ROLES = [UserRole.MATRON] as const;

/** Boarding-welfare transitions owned by leadership and the canonical matron. */
export const BOARDING_WELFARE_MANAGE_ROLES = [
  UserRole.ADMIN,
  UserRole.PRINCIPAL,
  UserRole.MATRON,
] as const;

export const BOARDING_EXEAT_REQUEST_ROLES = [
  ...BOARDING_WELFARE_READ_ROLES,
  UserRole.PARENT,
] as const;

export const BOARDING_WARDEN_DASHBOARD_ROLES = [
  UserRole.ADMIN,
  UserRole.PRINCIPAL,
  UserRole.WARDEN,
  UserRole.MATRON,
  UserRole.TEACHER,
] as const;
