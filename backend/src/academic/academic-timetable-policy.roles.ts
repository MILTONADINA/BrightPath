import { UserRole } from '../auth/roles.decorator';
import { TIMETABLE_WRITE_ROLES } from '../timetable/timetable-policy.roles';

/** Every canonical timetable writer plus established bootstrap operators. */
export const TIMETABLE_GENERATOR_ROLES = [
  ...TIMETABLE_WRITE_ROLES,
  UserRole.DEPUTY_PRINCIPAL,
  UserRole.REGISTRAR,
  UserRole.HOD,
] as const;
