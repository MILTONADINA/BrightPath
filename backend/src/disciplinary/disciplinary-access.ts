import { UserRole } from '../auth/roles.decorator';

/** Read/report access for canonical discipline-domain staff. */
export const DISCIPLINE_READ_ROLES = [
  UserRole.ADMIN,
  UserRole.PRINCIPAL,
  UserRole.TEACHER,
  UserRole.DEPUTY_PRINCIPAL,
  UserRole.SENIOR_MASTER,
  UserRole.DISCIPLINE_MASTER,
] as const;

/** Hearing, sanction, and policy-changing discipline operations. */
export const DISCIPLINE_MANAGE_ROLES = [
  UserRole.ADMIN,
  UserRole.PRINCIPAL,
  UserRole.DEPUTY_PRINCIPAL,
  UserRole.SENIOR_MASTER,
  UserRole.DISCIPLINE_MASTER,
] as const;
