import { UserRole } from '../auth/roles.decorator';

/** Roles whose own school row may create or mutate a calendar event. */
export const CALENDAR_EVENT_WRITE_ROLES = [
  UserRole.ADMIN,
  UserRole.PRINCIPAL,
  UserRole.TEACHER,
  UserRole.HOD,
] as const;

/** Roles whose own school row may read the ordinary calendar surface. */
export const CALENDAR_EVENT_READ_ROLES = [
  ...CALENDAR_EVENT_WRITE_ROLES,
  UserRole.PARENT,
  UserRole.STUDENT,
  UserRole.FINANCE,
  UserRole.EXAM_OFFICER,
  UserRole.OWNER,
] as const;

/** Export intentionally excludes finance and exam-officer-only grants. */
export const CALENDAR_EVENT_EXPORT_ROLES = [
  ...CALENDAR_EVENT_WRITE_ROLES,
  UserRole.PARENT,
  UserRole.STUDENT,
  UserRole.OWNER,
] as const;
