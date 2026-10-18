import { UserRole } from '../auth/roles.decorator';

export const TVET_INDUSTRY_READ_ROLES = [
  UserRole.ADMIN,
  UserRole.PRINCIPAL,
  UserRole.TVET_PRINCIPAL,
  UserRole.HOD_TVET,
  UserRole.INDUSTRIAL_LIAISON,
  UserRole.TEACHER,
] as const;

export const TVET_TRADE_READ_ROLES = [
  ...TVET_INDUSTRY_READ_ROLES,
  UserRole.TVET_DEPUTY,
  UserRole.TVET_REGISTRAR,
] as const;

export const TVET_PARTNER_READ_ROLES = [
  ...TVET_TRADE_READ_ROLES,
  UserRole.ATTACHMENT_COORDINATOR,
] as const;

export const TVET_PLACEMENT_READ_ROLES = [
  ...TVET_INDUSTRY_READ_ROLES,
  UserRole.ATTACHMENT_COORDINATOR,
] as const;

export const TVET_LEADER_ROLES = [
  UserRole.ADMIN,
  UserRole.PRINCIPAL,
  UserRole.TVET_PRINCIPAL,
] as const;

export const TVET_WORKLOAD_READ_ROLES = [
  ...TVET_LEADER_ROLES,
  UserRole.TVET_DEPUTY,
  UserRole.HOD_TVET,
  UserRole.TEACHER,
] as const;

export const TVET_PARTNER_WRITE_ROLES = [
  ...TVET_LEADER_ROLES,
  UserRole.INDUSTRIAL_LIAISON,
] as const;
