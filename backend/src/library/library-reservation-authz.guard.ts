import { ForbiddenException, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { APP_ROLES, AppRole, normalizeRole } from '../auth/app-roles';

const logger = new Logger('LibraryReservationAuthz');

/**
 * Roles this route treats as library STAFF — i.e. callers who may act on any
 * reservation rather than only their own.
 *
 * This is an explicit allowlist, deliberately NOT a role-tier comparison
 * (`getRoleLevel(role) < 80`). RolesGuard matches EXACTLY
 * (roles.guard.ts:179 `requiredRoles.some(r => normalizedUserRoles.includes(r))`),
 * so the reservation routes admit exactly ADMIN, LIBRARIAN, TEACHER, STUDENT
 * (library-circulation.controller.ts:107/121). A tier test would additionally
 * promote a caller who is admitted by their `student` role but happens to also
 * hold ANY other sub-80 role — e.g. student + tutorial_assistant(46), a
 * combination this route never authorized as staff — from "restricted to their
 * own records" to "may cancel anyone's reservation". That is wider than the
 * bug being fixed, so privilege is keyed off the route's own staff roles.
 *
 * PRINCIPAL/OWNER/PLATFORM_ADMIN are included because they are the standard
 * privileged roles elsewhere in the module; they cannot currently reach these
 * routes (exact-match @Roles), so listing them changes nothing today and keeps
 * the allowlist correct if the route decorators are widened later.
 */
const LIBRARY_STAFF_ROLES: readonly AppRole[] = [
  APP_ROLES.ADMIN,
  APP_ROLES.LIBRARIAN,
  APP_ROLES.TEACHER,
  APP_ROLES.PRINCIPAL,
  APP_ROLES.OWNER,
  APP_ROLES.PLATFORM_ADMIN,
];

export interface ReservationCaller {
  /**
   * True when EVERY role the caller holds in this tenant is end-user tier
   * (student/parent) — i.e. the caller is restricted to their own records.
   * False only when the caller provably holds at least one staff role.
   */
  isEndUserOnly: boolean;
  /**
   * The caller's own `students.id`. Guaranteed non-null when
   * `isEndUserOnly` is true (otherwise the resolver has already thrown);
   * always null for staff callers, who are not pinned to a student.
   */
  ownStudentId: string | null;
}

/**
 * Resolve the reservation caller's privilege FAIL-CLOSED.
 *
 * The previous implementation inferred "is the caller a student" from the
 * EXISTENCE of a `students` row. A STUDENT-role caller whose students row is
 * missing, not yet linked (`profile_id` is nullable) or soft-deleted
 * (`deleted_at`) therefore resolved to "not a student", and the caller fell
 * through to the PRIVILEGED branch — able to create or cancel ANY classmate's
 * reservation in the tenant (the Prisma DB role bypasses RLS, so tenant-scope
 * was the only remaining check).
 *
 * Privilege is now derived from the caller's ROLE (public.user_roles, the same
 * table RolesGuard trusts, tenant-scoped) rather than from row existence:
 *
 *  - no userId / no tenantId          -> DENY (identity unresolvable)
 *  - no normalizable role in tenant   -> DENY (privilege unprovable)
 *  - every role at end-user tier      -> restricted; the caller's own students
 *                                        row MUST resolve, else DENY
 *  - holds >= 1 staff role            -> privileged (unchanged behaviour)
 *
 * Every denial is logged so the failure is observable rather than silent.
 */
export async function resolveReservationCaller(
  prisma: PrismaService,
  userId: string,
  tenantId: string,
): Promise<ReservationCaller> {
  if (!userId || !tenantId) {
    logger.warn(
      `Reservation authz denied: unresolvable caller identity (userId=${userId ? 'set' : 'missing'}, tenantId=${tenantId ? 'set' : 'missing'})`,
    );
    throw new ForbiddenException('Caller identity could not be resolved');
  }

  const roleRows = await prisma.user_roles.findMany({
    // prisma-scan-allow-unbounded: INV-TRUTH-004 requires the complete
    // authorization set; DB-side DISTINCT bounds it by the finite role catalogue
    // without letting duplicate school-scoped rows consume a pre-filter cap.
    where: { user_id: userId, tenant_id: tenantId },
    select: { role: true },
    distinct: ['role'],
  });

  const roles = roleRows
    .map((r) => normalizeRole(r.role))
    .filter((r): r is NonNullable<typeof r> => r !== null);

  if (roles.length === 0) {
    logger.warn(
      `Reservation authz denied: no resolvable role for user=${userId} in tenant=${tenantId}`,
    );
    throw new ForbiddenException('Caller has no role in this tenant');
  }

  // Anything not on the staff allowlist — including an unrecognised role — is
  // treated as end-user tier (restricted), never as staff. Fail closed.
  const isEndUserOnly = !roles.some((role) =>
    LIBRARY_STAFF_ROLES.includes(role),
  );

  if (!isEndUserOnly) {
    // Staff caller (admin / librarian / teacher / ...): not pinned to a student.
    return { isEndUserOnly: false, ownStudentId: null };
  }

  const student = await prisma.students.findFirst({
    where: { profile_id: userId, tenant_id: tenantId, deleted_at: null },
    select: { id: true },
  });

  if (!student) {
    // FAIL CLOSED: a student/parent-tier caller owns nothing we can verify, so
    // there is no reservation they can prove ownership of. Previously this
    // silently promoted them to the privileged branch.
    logger.warn(
      `Reservation authz denied: end-user caller ${userId} has no live students row in tenant=${tenantId}`,
    );
    throw new ForbiddenException('No student record for this account');
  }

  return { isEndUserOnly: true, ownStudentId: student.id };
}
