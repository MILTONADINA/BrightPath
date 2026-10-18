import {
  APP_ROLES,
  type AppRole,
  ROLE_ALIASES,
  expandRoleImplications,
  getStaffRoles,
} from '../auth/app-roles';

/**
 * Role sets behind the portal broadcast audience labels (`all_staff`,
 * `all_teachers`, …).
 *
 * These are resolved by an EXACT `IN` match against `user_roles.role`
 * (communication-broadcast-recipient.helper.ts: `role: { in: filterIds }`),
 * with no alias or implication expansion anywhere downstream — and the column
 * is free text (`role String @db.VarChar(100)`) written straight from the
 * staff-create DTO, which admits every value of `getStaffRoles()`. A hand-kept
 * literal list was therefore not a "default": it was the WHOLE audience, and
 * every role missing from it was silently undeliverable while
 * `recipientCount` still reported success.
 *
 * The previous list was five strings — `teacher, hod, principal, admin,
 * finance` — so an "All Staff" notice never reached the bursar, the deputy
 * principal, the nurse, the exam officer or any lecturer/instructor, and "All
 * Teachers" never reached a class_teacher or a TVET hod_tvet. Deriving both
 * sets from the canonical role registry makes the audience follow the registry
 * whenever a role is added, instead of quietly shrinking.
 */

/**
 * Instructional staff across all three institution types the platform serves
 * (secondary, university, TVET). Mirrors the sibling TEACHING_ROLES in
 * announcement-audience.guard.ts — the two answer the same question ("is this
 * person a teacher?") on two surfaces and MUST stay in sync; that one is
 * module-private, so it cannot simply be imported.
 *
 * PRINCIPAL is retained from the previous map on purpose: the head teacher
 * teaches and has always received "All Teachers" notices, and dropping a
 * recipient is the exact failure this list exists to fix.
 */
const TEACHING_ROLES: readonly AppRole[] = [
  APP_ROLES.TEACHER,
  APP_ROLES.CLASS_TEACHER,
  APP_ROLES.HOD,
  APP_ROLES.HOD_TVET,
  APP_ROLES.DEPARTMENT_CHAIR,
  APP_ROLES.PROFESSOR,
  APP_ROLES.ASSOCIATE_PROFESSOR,
  APP_ROLES.SENIOR_LECTURER,
  APP_ROLES.LECTURER,
  APP_ROLES.ASSISTANT_LECTURER,
  APP_ROLES.TUTORIAL_ASSISTANT,
  APP_ROLES.ACADEMIC_ADVISOR,
  APP_ROLES.RESEARCH_ASSISTANT,
  APP_ROLES.CHIEF_INSTRUCTOR,
  APP_ROLES.INSTRUCTOR,
  APP_ROLES.WORKSHOP_SUPERVISOR,
  APP_ROLES.TECHNICIAN,
  APP_ROLES.PRINCIPAL,
];

/**
 * Widen a canonical role set to every string a stored `user_roles.role` may
 * hold for those roles, because the match is a literal `IN` and normalizes
 * neither side:
 *  - implications first (`class_teacher` IS-A `teacher`), so listing either
 *    end of the relation can never drop the other; and
 *  - every ROLE_ALIASES key that resolves INTO the set, so a legacy row saying
 *    `head_of_department` or `headmaster` still matches its canonical role.
 *
 * The alias sweep reads a frozen snapshot of the canonical set, so an alias
 * key that happens to also be a canonical role name can never chain a second
 * alias in behind it.
 */
function withStoredAliases(roles: readonly AppRole[]): string[] {
  const canonical = new Set<string>(expandRoleImplications(roles));
  const out = new Set<string>(canonical);
  for (const [alias, target] of Object.entries(ROLE_ALIASES)) {
    if (canonical.has(target)) out.add(alias);
  }
  return [...out];
}

/** Every role whose canonical domain record is `staff` (never parent/student). */
export const STAFF_AUDIENCE_ROLES: string[] =
  withStoredAliases(getStaffRoles());

/** Teaching staff only — `all_staff` additionally reaches admin/finance/support. */
export const TEACHING_AUDIENCE_ROLES: string[] =
  withStoredAliases(TEACHING_ROLES);

/** Portal audience labels -> (recipient_type, role filter) for dispatch. */
export const BROADCAST_AUDIENCE_ROLES: Readonly<
  Record<string, { recipient_type: string; roles: string[] }>
> = {
  all: { recipient_type: 'all', roles: [] },
  all_parents: { recipient_type: 'role', roles: [APP_ROLES.PARENT] },
  all_staff: { recipient_type: 'role', roles: STAFF_AUDIENCE_ROLES },
  all_teachers: { recipient_type: 'role', roles: TEACHING_AUDIENCE_ROLES },
  all_students: { recipient_type: 'role', roles: [APP_ROLES.STUDENT] },
};
