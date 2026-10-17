import { UserRole } from '../auth/roles.decorator';

/** Roles whose own school-scoped row may create or mutate a house. */
export const ACTIVITIES_HOUSE_WRITE_ROLES = [
  UserRole.ADMIN,
  UserRole.PRINCIPAL,
] as const;

export const ACTIVITIES_HOUSE_POINTS_WRITE_ROLES = [
  ...ACTIVITIES_HOUSE_WRITE_ROLES,
  UserRole.TEACHER,
] as const;

export const ACTIVITIES_HOUSE_READ_ROLES = [
  ...ACTIVITIES_HOUSE_POINTS_WRITE_ROLES,
  UserRole.STUDENT,
  UserRole.PARENT,
] as const;
