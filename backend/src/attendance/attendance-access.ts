import { APP_ROLES, type AppRole } from '../auth/app-roles';
import { requestGrantPrincipalId } from '../common/request-identity';

/**
 * The principal of a legacy /attendance write: the verified caller, or 403
 * while impersonating. The capture grant (BP-ATTENDANCE-CAPTURE-001,
 * attendance-capture-grant.helper) is read for this id, so an impersonator
 * never borrows the impersonated teacher's grant (request-identity: refused,
 * never resolved by reading either subject).
 */
export const capturePrincipal = requestGrantPrincipalId;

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

/**
 * Roles that may approve an attendance register (set status 'approved'). An
 * approved register is the official record, so approval is a school-leadership
 * act, not a teaching one. INV-AUTHZ-037; CTO default 2026-11-06, owner may
 * change this set later. Only the approval transition is gated by it; any
 * write-role may still create and edit a draft. It MUST stay a subset of
 * ATTENDANCE_WRITE_ROLES: an approver outside the write routes could never act.
 */
export const ATTENDANCE_APPROVER_ROLES: AppRole[] = [
  APP_ROLES.ADMIN,
  APP_ROLES.SCHOOL_ADMIN,
  APP_ROLES.PRINCIPAL,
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
