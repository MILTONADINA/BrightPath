import { UserRole } from '../auth/roles.decorator';

/** Read audiences proven by the mounted portal dashboard routes. */
export const TVET_PRINCIPAL_DASHBOARD_ROLES = [
  UserRole.ADMIN,
  UserRole.PRINCIPAL,
  UserRole.TVET_PRINCIPAL,
  UserRole.TVET_DEPUTY,
  UserRole.TVET_REGISTRAR,
] as const;

export const TVET_LIAISON_DASHBOARD_ROLES = [
  UserRole.ADMIN,
  UserRole.PRINCIPAL,
  UserRole.TEACHER,
  UserRole.TVET_PRINCIPAL,
  UserRole.INDUSTRIAL_LIAISON,
  UserRole.ATTACHMENT_COORDINATOR,
] as const;

export const TVET_HOD_DASHBOARD_ROLES = [
  UserRole.ADMIN,
  UserRole.PRINCIPAL,
  UserRole.HOD,
  UserRole.TVET_PRINCIPAL,
  UserRole.HOD_TVET,
  UserRole.TVET_DEPUTY,
] as const;

export const TVET_WORKSHOP_DASHBOARD_ROLES = [
  UserRole.ADMIN,
  UserRole.PRINCIPAL,
  UserRole.TEACHER,
  UserRole.TVET_PRINCIPAL,
  UserRole.WORKSHOP_SUPERVISOR,
  UserRole.CHIEF_INSTRUCTOR,
] as const;

export const TVET_INSTRUCTOR_DASHBOARD_ROLES = [
  UserRole.ADMIN,
  UserRole.TEACHER,
  UserRole.INSTRUCTOR,
  UserRole.TVET_PRINCIPAL,
  UserRole.HOD_TVET,
  UserRole.TVET_DEPUTY,
  UserRole.CHIEF_INSTRUCTOR,
] as const;
