import type { AppRole } from '../auth/app-roles';
import { UserRole } from '../auth/roles.decorator';

/**
 * INV-AUTHZ-002 — every assignable role MUST be reachable.
 *
 * `academic_advisor`, `research_assistant`, `associate_professor`,
 * `tutorial_assistant` and `professor` are all offered by the portal's staff
 * picker (`apps/portal/src/lib/constants/roles.ts`), pass `getStaffRoles()` on
 * POST /staff, and clear the invitation ceiling — yet appeared in ZERO
 * `@Roles(...)` sites backend-wide. `RolesGuard` matches exactly and
 * `ROLE_IMPLICATIONS` only widens class_teacher→teacher, so each of those
 * accounts held a valid tenant-scoped `user_roles` row that authorised nothing:
 * the portal capability map routes them to a university dashboard
 * (`hooks/useCapabilities/roles-extended.ts`) whose every call answered 403.
 *
 * The two lists below are the single place those dashboards' audiences are
 * declared, so a new university role is granted or withheld once instead of per
 * route.
 */

/**
 * Read audience of the registrar dashboard. `academic_advisor` is routed to
 * `/university/registrar/dashboard` and advertises `view_student_records`;
 * all three routes are tenant-scoped reads.
 */
export const REGISTRAR_DASHBOARD_ROLES: AppRole[] = [
  UserRole.ADMIN,
  UserRole.VICE_CHANCELLOR,
  UserRole.REGISTRAR,
  UserRole.ACADEMIC_ADVISOR,
];

/**
 * Read audience of the lecturer dashboard. Both routes are scoped to the
 * CALLER (`instructor_id = req.user.sub`), so a role here can only ever see its
 * own sections — `research_assistant`, which `university-fk-guards.ts` does not
 * accept as an instructor, simply sees an empty list rather than a 403 page.
 */
export const LECTURER_DASHBOARD_ROLES: AppRole[] = [
  UserRole.ADMIN,
  UserRole.VICE_CHANCELLOR,
  UserRole.DEAN,
  UserRole.ASSOCIATE_DEAN,
  UserRole.DEPARTMENT_CHAIR,
  UserRole.TEACHER,
  UserRole.PROFESSOR,
  UserRole.ASSOCIATE_PROFESSOR,
  UserRole.SENIOR_LECTURER,
  UserRole.LECTURER,
  UserRole.ASSISTANT_LECTURER,
  UserRole.TUTORIAL_ASSISTANT,
  UserRole.RESEARCH_ASSISTANT,
];
