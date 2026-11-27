import { UserRole } from '../auth/roles.decorator';

/**
 * features/feature-62: route roles for the tertiary structure, appointment and
 * registration-preparation routes. These ONLY let RolesGuard resolve the
 * caller's school-scoped role rows; they never authorize. Every service call
 * additionally requires an explicit capability grant (deny by default,
 * OWNER-GRANT-001) and, where relevant, a current office fact.
 */
export const TERTIARY_STRUCTURE_ROLES = [
  UserRole.ADMIN,
  UserRole.REGISTRAR,
  UserRole.VICE_CHANCELLOR,
  UserRole.DEPUTY_VICE_CHANCELLOR,
] as const;

export const TERTIARY_APPOINTMENT_ROLES = [
  UserRole.ADMIN,
  UserRole.REGISTRAR,
] as const;

export const TERTIARY_REGISTRATION_PREPARATION_ROLES = [
  UserRole.STUDENT,
  UserRole.REGISTRAR,
  UserRole.LECTURER,
] as const;
