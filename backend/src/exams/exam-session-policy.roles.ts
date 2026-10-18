import { UserRole } from '../auth/roles.decorator';

/** Roles whose own school-scoped row may create an exam session. */
export const EXAM_SESSION_WRITE_ROLES = [
  UserRole.ADMIN,
  UserRole.EXAM_OFFICER,
] as const;
