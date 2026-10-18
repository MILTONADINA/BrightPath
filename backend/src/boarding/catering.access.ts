import { UserRole } from '../auth/roles.decorator';

export const CATERING_READ_ROLES = [
  UserRole.ADMIN,
  UserRole.PRINCIPAL,
  UserRole.TEACHER,
  UserRole.COOK,
] as const;

export const CATERING_MANAGE_ROLES = [
  UserRole.ADMIN,
  UserRole.PRINCIPAL,
  UserRole.COOK,
] as const;
