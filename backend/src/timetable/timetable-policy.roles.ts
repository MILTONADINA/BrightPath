import { UserRole } from '../auth/roles.decorator';

/** Roles whose canonical permissions include timetable creation and updates. */
export const TIMETABLE_WRITE_ROLES = [
  UserRole.ADMIN,
  UserRole.PRINCIPAL,
  UserRole.DEPUTY_ACADEMICS,
  UserRole.DIRECTOR_OF_STUDIES,
] as const;

/** Whole-timetable or entry deletion is reserved for destructive operators. */
export const TIMETABLE_DESTRUCTIVE_ROLES = [
  UserRole.ADMIN,
  UserRole.PRINCIPAL,
] as const;

/** Timetable readers, including the two scheduling roles above. */
export const TIMETABLE_READ_ROLES = [
  ...TIMETABLE_WRITE_ROLES,
  UserRole.TEACHER,
] as const;

export const TIMETABLE_ACTIVE_READ_ROLES = [
  ...TIMETABLE_READ_ROLES,
  UserRole.STUDENT,
] as const;

export const TIMETABLE_STUDENT_READ_ROLES = [
  UserRole.STUDENT,
  UserRole.PARENT,
  UserRole.TEACHER,
  UserRole.ADMIN,
  UserRole.SCHOOL_ADMIN,
  UserRole.PRINCIPAL,
  UserRole.HOD,
  UserRole.REGISTRAR,
] as const;
