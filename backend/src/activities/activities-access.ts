import { UserRole } from '../auth/roles.decorator';

/** Canonical staff roles that operate the activities and sports domain. */
export const ACTIVITIES_OPERATOR_ROLES = [
  UserRole.ADMIN,
  UserRole.PRINCIPAL,
  UserRole.TEACHER,
  UserRole.SENIOR_MASTER,
  UserRole.GAMES_MASTER,
] as const;

/** Activities managers may create domain records without gaining unrelated powers. */
export const ACTIVITIES_MANAGER_ROLES = [
  UserRole.ADMIN,
  UserRole.PRINCIPAL,
  UserRole.SENIOR_MASTER,
  UserRole.GAMES_MASTER,
] as const;
