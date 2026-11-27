import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { APP_ROLES, normalizeRole } from '../auth/app-roles';
import { ENROLLED_STATUSES } from '../students/enrollment-status';
import type { ActorRoleRow } from '../common/organization-scope.helper';

/**
 * Server-derived announcement AUDIENCE predicate.
 *
 * `announcements` carries the targeting columns (backend/prisma/schema.prisma
 * model announcements):
 *   target_audience String   @db.VarChar(50)   // NOT NULL
 *   target_grade_id String?  @db.Uuid
 *   target_class_id String?  @db.Uuid          // FK -> classes.id
 *   expires_at      DateTime? @db.Timestamptz(6)
 *
 * Before this guard the ONLY audience filter was the caller-supplied
 * `?target_audience=` query param, so a STUDENT calling
 * `GET /communication/announcements` with no param received rows whose
 * target_audience was 'staff'/'teachers', rows targeted at another class, and
 * rows whose expires_at had already passed.
 *
 * The predicate is now derived from the caller's OWN roles (re-read from
 * `user_roles`, tenant-scoped) and their own enrolment. A client-supplied
 * target_audience may only NARROW that set, never widen it.
 */

export const AUDIENCE_ALL = 'all';
/** Rows whose real audience is decided by target_class_id, not by the label. */
export const AUDIENCE_CLASS = 'class';
export const AUDIENCE_STUDENTS = 'students';
export const AUDIENCE_PARENTS = 'parents';
export const AUDIENCE_TEACHERS = 'teachers';
export const AUDIENCE_STAFF = 'staff';

/**
 * Audiences that are NEVER staff-only. Used as the fail-closed fallback on the
 * fetch-by-id path, where the caller's user id is not available (see
 * {@link nonStaffFallbackAudienceWhere}).
 */
export const NON_STAFF_AUDIENCES: string[] = [
  AUDIENCE_ALL,
  AUDIENCE_CLASS,
  AUDIENCE_STUDENTS,
  AUDIENCE_PARENTS,
];

/**
 * Roles whose audience is 'teachers' (they also read the broader 'staff'
 * bulletins). Most of these are ALSO announcement-staff and therefore never
 * reach the non-staff branch; the lecturer / instructor / technician family is
 * not, which is exactly why the mapping has to exist.
 */
const TEACHING_ROLES: readonly string[] = [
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
];

/**
 * Map the caller's roles onto the set of target_audience values they may read.
 *
 * 'all' and 'class' are always included — 'all' is the un-targeted bulletin and
 * 'class' rows are gated by {@link classScopeWhere} instead of by the label.
 * An UNKNOWN role contributes nothing (fail closed), so a caller with no
 * recognised role sees only un-targeted announcements.
 */
export function audiencesForRoles(roles: readonly string[]): string[] {
  const out = new Set<string>([AUDIENCE_ALL, AUDIENCE_CLASS]);
  for (const raw of roles) {
    const role = normalizeRole(String(raw ?? ''));
    if (!role) continue;
    if (role === APP_ROLES.STUDENT) out.add(AUDIENCE_STUDENTS);
    else if (role === APP_ROLES.PARENT) out.add(AUDIENCE_PARENTS);
    else if (TEACHING_ROLES.includes(role)) {
      out.add(AUDIENCE_TEACHERS);
      out.add(AUDIENCE_STAFF);
    } else out.add(AUDIENCE_STAFF);
  }
  return [...out];
}

/**
 * A client-supplied target_audience may only NARROW the server-derived set.
 * An audience the caller is not entitled to yields an EMPTY set, which Prisma
 * evaluates as "matches nothing" — never as "no filter".
 */
export function narrowAudiences(
  allowed: readonly string[],
  requested?: string,
): string[] {
  if (!requested) return [...allowed];
  return allowed.filter((a) => a === requested);
}

/** expires_at is nullable — a NULL expiry means "never expires". */
export function notExpiredWhere(now: Date): Prisma.announcementsWhereInput {
  return { OR: [{ expires_at: null }, { expires_at: { gt: now } }] };
}

/**
 * Class/grade targeting. An announcement with neither target set is school
 * wide; one with either set is only readable by a caller whose (or whose
 * child's) live enrolment matches. A caller with no enrolment therefore sees
 * only the un-targeted rows.
 */
export function classScopeWhere(
  classIds: readonly string[],
  gradeIds: readonly string[],
): Prisma.announcementsWhereInput {
  const or: Prisma.announcementsWhereInput[] = [
    { target_class_id: null, target_grade_id: null },
  ];
  if (classIds.length) or.push({ target_class_id: { in: [...classIds] } });
  if (gradeIds.length) or.push({ target_grade_id: { in: [...gradeIds] } });
  return { OR: or };
}

/**
 * Resolve the classes/grades the caller belongs to — either as the student
 * themselves (students.profile_id) or as a guardian of one (the proven
 * `guardians: { user_id }` join used by ParentsChildrenService; note
 * student_guardians.guardian_id holds a guardians.id, NOT a user id).
 *
 * announcements.target_class_id references `classes.id`, while an enrolment
 * yields a `class_sections.id` — so the class id has to be read through
 * class_sections.class_id (nullable) rather than used directly.
 */
export async function resolveViewerClassScope(
  prisma: PrismaService,
  userId: string,
  tenantId: string,
  organizationId?: string,
): Promise<{ classIds: string[]; gradeIds: string[] }> {
  const [self, links] = await Promise.all([
    prisma.students.findMany({
      // INV-TRUTH-004: viewer authorization must use every live self row; a
      // cap before the student-id union could hide a legitimate class scope.
      where: {
        tenant_id: tenantId,
        profile_id: userId,
        deleted_at: null,
        ...(organizationId ? { organization_id: organizationId } : {}),
      },
      select: { id: true },
      // prisma-scan-allow-unbounded: complete authorization set for one
      // tenant-scoped profile; students.profile_id is indexed but not unique.
    }),
    prisma.student_guardians.findMany({
      // INV-TRUTH-004: guardian authorization must include every linked child;
      // capping before the student-id union hid announcements for later links.
      where: {
        tenant_id: tenantId,
        guardians: { user_id: userId, tenant_id: tenantId },
        students: {
          deleted_at: null,
          ...(organizationId ? { organization_id: organizationId } : {}),
        },
      },
      select: { student_id: true },
      // prisma-scan-allow-unbounded: complete child scope for one guardian is
      // required before class/grade authorization can be decided.
    }),
  ]);

  const studentIds = [
    ...new Set([...self.map((s) => s.id), ...links.map((l) => l.student_id)]),
  ];
  if (!studentIds.length) return { classIds: [], gradeIds: [] };

  const enrolments = await prisma.student_enrollments.findMany({
    // INV-TRUTH-004: class/grade authorization must include every active
    // enrolment; a cap before the Set aggregation silently narrowed access.
    where: {
      tenant_id: tenantId,
      student_id: { in: studentIds },
      deleted_at: null,
      status: { in: ENROLLED_STATUSES },
    },
    select: {
      grade_level_id: true,
      class_sections: { select: { class_id: true } },
    },
    // prisma-scan-allow-unbounded: bounded to the resolved student-id set, and
    // every active enrolment is authoritative for announcement visibility.
  });

  const classIds = new Set<string>();
  const gradeIds = new Set<string>();
  for (const e of enrolments) {
    if (e.class_sections?.class_id) classIds.add(e.class_sections.class_id);
    if (e.grade_level_id) gradeIds.add(e.grade_level_id);
  }
  return { classIds: [...classIds], gradeIds: [...gradeIds] };
}

/**
 * Fail-closed audience predicate for the fetch-by-id path, where the caller's
 * user id never reaches the service (CommunicationService.getAnnouncement only
 * forwards id + tenantId + roles). It cannot distinguish student from parent,
 * but it DOES stop the reported leak: a non-staff caller can no longer read a
 * 'staff'/'teachers' announcement, nor an expired one, by id.
 */
export function nonStaffFallbackAudienceWhere(
  now: Date,
): Prisma.announcementsWhereInput {
  return {
    target_audience: { in: NON_STAFF_AUDIENCES },
    AND: [notExpiredWhere(now)],
  };
}

export interface AudienceWhereOptions {
  userId: string;
  tenantId: string;
  /** isAnnouncementStaff(callerRoles) — staff read every audience. */
  isStaff: boolean;
  /** Optional client filter; may only narrow the derived set. */
  requestedAudience?: string;
  now?: Date;
  /** Same-row roles effective in the announcement's organization branch. */
  roleRows?: readonly ActorRoleRow[];
  /** Restrict student/guardian class scope to this organization branch. */
  organizationId?: string;
}

/**
 * Build the audience half of the announcements WHERE clause. The published /
 * publish_at gate stays in AnnouncementsService — this returns only the
 * audience, expiry and class-scope predicates so the two compose without
 * colliding on the single top-level `OR` key (both live under `AND`).
 */
export async function buildAudienceWhere(
  prisma: PrismaService,
  opts: AudienceWhereOptions,
): Promise<Prisma.announcementsWhereInput> {
  if (opts.isStaff) {
    return opts.requestedAudience
      ? { target_audience: opts.requestedAudience }
      : {};
  }

  const now = opts.now ?? new Date();
  // Re-read the roles TENANT-SCOPED rather than trusting anything client-side;
  // an unscoped read would let a role held in another tenant widen the set.
  const roleRows =
    opts.roleRows ??
    (await prisma.user_roles.findMany({
      // INV-TRUTH-004: audience authorization must consider the caller's full
      // tenant role set; a cap could hide the role that grants parent/student
      // audience membership and make a short role set look authoritative.
      where: { user_id: opts.userId, tenant_id: opts.tenantId },
      select: { role: true },
      // prisma-scan-allow-unbounded: authorization must consider every role row
      // held by this one user in this tenant.
    }));
  const allowed = narrowAudiences(
    audiencesForRoles(roleRows.map((r) => r.role)),
    opts.requestedAudience,
  );
  const { classIds, gradeIds } = await resolveViewerClassScope(
    prisma,
    opts.userId,
    opts.tenantId,
    opts.organizationId,
  );

  return {
    target_audience: { in: allowed },
    AND: [notExpiredWhere(now), classScopeWhere(classIds, gradeIds)],
  };
}
