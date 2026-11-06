import { APP_ROLES, type AppRole } from '../auth/app-roles';

/**
 * University instructors accepted by `university-fk-guards.ts` as a course
 * instructor. Their portal capabilities advertise attendance, and the
 * object-level attendance guard still limits each non-privileged caller to a
 * class where their profile/staff record is assigned.
 */
export const UNIVERSITY_ATTENDANCE_ROLES: AppRole[] = [
  APP_ROLES.PROFESSOR,
  APP_ROLES.ASSOCIATE_PROFESSOR,
  APP_ROLES.SENIOR_LECTURER,
  APP_ROLES.LECTURER,
  APP_ROLES.ASSISTANT_LECTURER,
  APP_ROLES.TUTORIAL_ASSISTANT,
];

/** Online and offline attendance writes must expose the same role boundary. */
export const ATTENDANCE_WRITE_ROLES: AppRole[] = [
  APP_ROLES.ADMIN,
  APP_ROLES.SCHOOL_ADMIN,
  APP_ROLES.TEACHER,
  APP_ROLES.CLASS_TEACHER,
  APP_ROLES.HOD,
  APP_ROLES.HOD_TVET,
  APP_ROLES.PRINCIPAL,
  ...UNIVERSITY_ATTENDANCE_ROLES,
];

export const ATTENDANCE_STAFF_READ_ROLES: AppRole[] = [
  ...ATTENDANCE_WRITE_ROLES,
  APP_ROLES.DEPUTY_PRINCIPAL,
  APP_ROLES.SENIOR_MASTER,
];

/**
 * School-wide figures (GET /attendance/stats/school, GET /attendance/trends)
 * aggregate every register of the caller's school. They are school-leadership
 * views; teachers and other staff-read roles get their class/own views instead.
 * INV-TENANCY-020.
 */
export const ATTENDANCE_SCHOOL_WIDE_READ_ROLES: AppRole[] = [
  APP_ROLES.ADMIN,
  APP_ROLES.SCHOOL_ADMIN,
  APP_ROLES.PRINCIPAL,
  APP_ROLES.DEPUTY_PRINCIPAL,
  APP_ROLES.SENIOR_MASTER,
];
