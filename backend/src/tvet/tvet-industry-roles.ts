import { UserRole } from '../auth/roles.decorator';

export const TVET_INDUSTRY_READ_ROLES = [
  UserRole.ADMIN,
  UserRole.PRINCIPAL,
  UserRole.TVET_PRINCIPAL,
  UserRole.HOD_TVET,
  UserRole.INDUSTRIAL_LIAISON,
  UserRole.TEACHER,
] as const;

export const TVET_LEADER_ROLES = [
  UserRole.ADMIN,
  UserRole.PRINCIPAL,
  UserRole.TVET_PRINCIPAL,
] as const;

export const TVET_PARTNER_WRITE_ROLES = [
  ...TVET_LEADER_ROLES,
  UserRole.INDUSTRIAL_LIAISON,
] as const;
