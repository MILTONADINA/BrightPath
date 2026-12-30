import { Prisma } from '@prisma/client';
import { UserRole } from '../auth/roles.decorator';
import type {
  ActorOrganizationScope,
  ActorRoleRow,
} from '../common/organization-scope.helper';
import {
  resolveActorRoleRows,
  roleRowsAuthorizingCapabilities,
  scopeFromRoleRows,
} from '../common/organization-scope.helper';
import { governedClassAssignmentsSql } from '../hod/subject-assignments/subject-assignment.in-force.sql';
import {
  GUARDIAN_PATH_PROJECTION,
  liveRelationshipExistsSql,
} from '../identity/learner-relationship-path-narrowing.helper';
import { PrismaService } from '../prisma/prisma.service';
import {
  assigneesCountingAt,
  teachingSchoolsOf,
} from '../teacher/teaching-assignee.helper';

export interface ConversationRecipient {
  id: string;
  first_name: string;
  last_name: string;
}

interface RecipientRow {
  id: string;
  full_name: string | null;
}

const DIRECTORY_CAP = 1000;

function capabilityScope(
  rows: readonly ActorRoleRow[],
  roles: readonly string[],
): ActorOrganizationScope | null {
  const authorized = roleRowsAuthorizingCapabilities(rows, roles);
  return authorized.length ? scopeFromRoleRows(authorized) : null;
}

function organizationSql(
  scope: ActorOrganizationScope,
  column: Prisma.Sql,
): Prisma.Sql {
  if (scope.tenantWide) return Prisma.empty;
  if (scope.organizationIds.length === 0) return Prisma.sql`AND FALSE`;
  return Prisma.sql`AND ${column} IN (${Prisma.join(scope.organizationIds)})`;
}

function targetRecipientSql(
  targetIds: readonly string[] | undefined,
  column: Prisma.Sql,
): Prisma.Sql {
  if (targetIds === undefined) return Prisma.empty;
  if (targetIds.length === 0) return Prisma.sql`AND FALSE`;
  return Prisma.sql`AND ${column} IN (${Prisma.join([...targetIds])})`;
}

/** A teacher is returned once per school; the targeted probe's LIMIT counts rows. */
const PARENT_SCHOOL_ROWS = 20;

const recipientLimit = (targetIds?: readonly string[]) =>
  targetIds === undefined ? DIRECTORY_CAP : Math.max(targetIds.length, 1);

function present(rows: RecipientRow[], actorUserId: string) {
  const unique = new Map<string, ConversationRecipient>();
  for (const row of rows) {
    if (!row.id || row.id === actorUserId || unique.has(row.id)) continue;
    const [first, ...last] = (row.full_name ?? '').trim().split(/\s+/);
    unique.set(row.id, {
      id: row.id,
      first_name: first ?? '',
      last_name: last.join(' '),
    });
  }
  return [...unique.values()]
    .sort((a, b) =>
      `${a.first_name}\u0000${a.last_name}\u0000${a.id}`.localeCompare(
        `${b.first_name}\u0000${b.last_name}\u0000${b.id}`,
      ),
    )
    .slice(0, DIRECTORY_CAP);
}

/** Exact guardian-child relationships expanded only to assigned educators. */
async function recipientsForParent(
  prisma: PrismaService,
  tenantId: string,
  actorUserId: string,
  scope: ActorOrganizationScope,
  targetIds?: readonly string[],
): Promise<RecipientRow[]> {
  return prisma.$queryRaw<RecipientRow[]>(Prisma.sql`
    WITH child_sections AS (
      SELECT DISTINCT
        child.organization_id,
        section.id AS class_section_id,
        section.class_id
      FROM guardians guardian
      JOIN student_guardians link
        ON link.guardian_id = guardian.id
       AND link.tenant_id = ${tenantId}::uuid
      JOIN students child
        ON child.id = link.student_id
       AND child.tenant_id = ${tenantId}::uuid
       AND child.deleted_at IS NULL
      JOIN student_enrollments enrollment
        ON enrollment.student_id = child.id
       AND enrollment.tenant_id = ${tenantId}::uuid
       AND enrollment.deleted_at IS NULL
       AND enrollment.status IN ('active', 'enrolled')
      JOIN class_sections section
        ON section.id = enrollment.class_section_id
       AND section.tenant_id = ${tenantId}::uuid
       AND section.is_active = TRUE
      WHERE guardian.tenant_id = ${tenantId}::uuid
        AND guardian.user_id = ${actorUserId}::uuid
        ${organizationSql(scope, Prisma.sql`child.organization_id`)}
        ${liveRelationshipExistsSql(
          tenantId,
          Prisma.sql`child.id`,
          Prisma.sql`child.organization_id`,
          Prisma.sql`${actorUserId}::uuid`,
          GUARDIAN_PATH_PROJECTION,
        )}
    ), candidate_teachers AS (
      SELECT child.organization_id,
             COALESCE(section_teacher.user_id, section.class_teacher_id) AS user_id
      FROM child_sections child
      JOIN class_sections section
        ON section.id = child.class_section_id
       AND section.tenant_id = ${tenantId}::uuid
      LEFT JOIN staff section_teacher
        ON section_teacher.id = section.class_teacher_id
       AND section_teacher.tenant_id = ${tenantId}::uuid
       AND section_teacher.deleted_at IS NULL
      WHERE section.class_teacher_id IS NOT NULL

      UNION
      SELECT child.organization_id, class_teacher.user_id
      FROM child_sections child
      JOIN classes school_class
        ON school_class.id = child.class_id
       AND school_class.tenant_id = ${tenantId}::uuid
       AND school_class.is_active = TRUE
      JOIN staff class_teacher
        ON class_teacher.id = school_class.class_teacher_id
       AND class_teacher.tenant_id = ${tenantId}::uuid
       AND class_teacher.deleted_at IS NULL

      UNION
      SELECT child.organization_id, subject_teacher.teacher_id
      FROM child_sections child
      JOIN class_subjects subject_teacher
        ON subject_teacher.class_section_id = child.class_section_id
       AND subject_teacher.tenant_id = ${tenantId}::uuid
      WHERE subject_teacher.teacher_id IS NOT NULL

      UNION
      SELECT child.organization_id, timetable_teacher.user_id
      FROM child_sections child
      JOIN timetable_entries entry
        ON entry.class_section_id = child.class_section_id
       AND entry.tenant_id = ${tenantId}::uuid
      JOIN timetables timetable
        ON timetable.id = entry.timetable_id
       AND timetable.tenant_id = ${tenantId}::uuid
       AND timetable.is_active = TRUE
      JOIN staff timetable_teacher
        ON timetable_teacher.id = entry.teacher_id
       AND timetable_teacher.tenant_id = ${tenantId}::uuid
       AND timetable_teacher.deleted_at IS NULL

      UNION
      SELECT child.organization_id, assignment.teacher_user_id
      FROM child_sections child
      JOIN subject_assignments assignment
        ON assignment.class_id = child.class_id
       AND assignment.tenant_id = ${tenantId}::uuid
       AND assignment.is_active IS DISTINCT FROM FALSE

      UNION
      SELECT child.organization_id, assigned_staff.user_id
      FROM child_sections child
      JOIN staff_subject_assignments assignment
        ON assignment.class_id = child.class_id
       AND assignment.tenant_id = ${tenantId}::uuid
      JOIN staff assigned_staff
        ON assigned_staff.id = assignment.staff_id
       AND assigned_staff.tenant_id = ${tenantId}::uuid
       AND assigned_staff.deleted_at IS NULL

      UNION
      SELECT child.organization_id, governed.user_id
      FROM child_sections child
      JOIN (${governedClassAssignmentsSql(tenantId)}) governed
        ON governed.class_id = child.class_id
       AND governed.organization_id = child.organization_id
    )
    SELECT DISTINCT profile.id, profile.full_name,
      candidate.organization_id
    FROM candidate_teachers candidate
    JOIN profiles profile
      ON profile.id = candidate.user_id
     AND profile.tenant_id = ${tenantId}::uuid
    WHERE candidate.user_id IS NOT NULL
      AND candidate.user_id <> ${actorUserId}::uuid
      ${targetRecipientSql(targetIds, Prisma.sql`candidate.user_id`)}
      AND EXISTS (
        SELECT 1
        FROM user_roles role_row
        WHERE role_row.user_id = candidate.user_id
          AND role_row.tenant_id = ${tenantId}::uuid
          AND LOWER(BTRIM(role_row.role)) IN ('teacher', 'class_teacher')
          AND (
            role_row.organization_id IS NULL
            OR role_row.organization_id = candidate.organization_id
          )
    )
    ORDER BY profile.full_name NULLS LAST, profile.id
    LIMIT ${targetIds === undefined ? DIRECTORY_CAP : recipientLimit(targetIds) * PARENT_SCHOOL_ROWS}
  `);
}

/** Guardians of students in classes the actor actually teaches/co-teaches. */
async function recipientsForTeacher(
  prisma: PrismaService,
  tenantId: string,
  actorUserId: string,
  scope: ActorOrganizationScope,
  targetIds?: readonly string[],
): Promise<RecipientRow[]> {
  return prisma.$queryRaw<RecipientRow[]>(Prisma.sql`
    WITH actor_staff AS (
      SELECT id
      FROM staff
      WHERE user_id = ${actorUserId}::uuid
        AND tenant_id = ${tenantId}::uuid
        AND deleted_at IS NULL
    ), owned_sections AS (
      SELECT entry.class_section_id
      FROM timetable_entries entry
      JOIN timetables timetable
        ON timetable.id = entry.timetable_id
       AND timetable.tenant_id = ${tenantId}::uuid
       AND timetable.is_active = TRUE
      JOIN actor_staff actor ON actor.id = entry.teacher_id
      WHERE entry.tenant_id = ${tenantId}::uuid

      UNION
      SELECT section.id
      FROM class_sections section
      WHERE section.tenant_id = ${tenantId}::uuid
        AND section.is_active = TRUE
        AND (
          section.class_teacher_id = ${actorUserId}::uuid
          OR EXISTS (
            SELECT 1 FROM actor_staff actor
            WHERE actor.id = section.class_teacher_id
          )
        )

      UNION
      SELECT subject.class_section_id
      FROM class_subjects subject
      WHERE subject.tenant_id = ${tenantId}::uuid
        AND subject.teacher_id = ${actorUserId}::uuid

      UNION
      SELECT section.id
      FROM classes school_class
      JOIN class_sections section
        ON section.class_id = school_class.id
       AND section.tenant_id = ${tenantId}::uuid
       AND section.is_active = TRUE
      JOIN actor_staff actor ON actor.id = school_class.class_teacher_id
      WHERE school_class.tenant_id = ${tenantId}::uuid
        AND school_class.is_active = TRUE

      UNION
      SELECT section.id
      FROM subject_assignments assignment
      JOIN class_sections section
        ON section.class_id = assignment.class_id
       AND section.tenant_id = ${tenantId}::uuid
       AND section.is_active = TRUE
      WHERE assignment.tenant_id = ${tenantId}::uuid
        AND assignment.teacher_user_id = ${actorUserId}::uuid
        AND assignment.is_active IS DISTINCT FROM FALSE

      UNION
      SELECT section.id
      FROM staff_subject_assignments assignment
      JOIN actor_staff actor ON actor.id = assignment.staff_id
      JOIN class_sections section
        ON section.class_id = assignment.class_id
       AND section.tenant_id = ${tenantId}::uuid
       AND section.is_active = TRUE
      WHERE assignment.tenant_id = ${tenantId}::uuid

      UNION
      SELECT section.id
      FROM (${governedClassAssignmentsSql(tenantId)}) governed
      JOIN actor_staff actor ON actor.id = governed.staff_id
      JOIN class_sections section
        ON section.class_id = governed.class_id
       AND section.tenant_id = ${tenantId}::uuid
       AND section.is_active = TRUE
    )
    SELECT DISTINCT
      guardian.user_id AS id,
      COALESCE(profile.full_name, guardian.first_name || ' ' || guardian.last_name)
        AS full_name
    FROM owned_sections owned
    JOIN student_enrollments enrollment
      ON enrollment.class_section_id = owned.class_section_id
     AND enrollment.tenant_id = ${tenantId}::uuid
     AND enrollment.deleted_at IS NULL
     AND enrollment.status IN ('active', 'enrolled')
    JOIN students student
      ON student.id = enrollment.student_id
     AND student.tenant_id = ${tenantId}::uuid
     AND student.deleted_at IS NULL
    JOIN student_guardians link
      ON link.student_id = student.id
     AND link.tenant_id = ${tenantId}::uuid
    JOIN guardians guardian
      ON guardian.id = link.guardian_id
     AND guardian.tenant_id = ${tenantId}::uuid
     AND guardian.user_id IS NOT NULL
    JOIN profiles profile
      ON profile.id = guardian.user_id
     AND profile.tenant_id = ${tenantId}::uuid
    WHERE guardian.user_id <> ${actorUserId}::uuid
      ${organizationSql(scope, Prisma.sql`student.organization_id`)}
      ${targetRecipientSql(targetIds, Prisma.sql`guardian.user_id`)}
      ${liveRelationshipExistsSql(
        tenantId,
        Prisma.sql`student.id`,
        Prisma.sql`student.organization_id`,
        Prisma.sql`guardian.user_id`,
        GUARDIAN_PATH_PROJECTION,
      )}
      AND EXISTS (
        SELECT 1
        FROM user_roles role_row
        WHERE role_row.user_id = guardian.user_id
          AND role_row.tenant_id = ${tenantId}::uuid
          AND LOWER(BTRIM(role_row.role)) = 'parent'
          AND (
            role_row.organization_id IS NULL
            OR role_row.organization_id = student.organization_id
          )
    )
    ORDER BY full_name NULLS LAST, guardian.user_id
    LIMIT ${recipientLimit(targetIds)}
  `);
}

/** Guardians in classes attached to subjects in the HOD's live department. */
async function recipientsForHod(
  prisma: PrismaService,
  tenantId: string,
  actorUserId: string,
  scope: ActorOrganizationScope,
  targetIds?: readonly string[],
): Promise<RecipientRow[]> {
  return prisma.$queryRaw<RecipientRow[]>(Prisma.sql`
    WITH actor_departments AS (
      SELECT assignment.department_id
      FROM hod_assignments assignment
      JOIN departments department
        ON department.id = assignment.department_id
       AND department.tenant_id = ${tenantId}::uuid
       AND department.is_active IS DISTINCT FROM FALSE
      WHERE assignment.user_id = ${actorUserId}::uuid
        AND assignment.tenant_id = ${tenantId}::uuid
        AND assignment.start_date <= CURRENT_DATE
        AND (assignment.end_date IS NULL OR assignment.end_date >= CURRENT_DATE)
        ${organizationSql(scope, Prisma.sql`department.organization_id`)}
    ), owned_sections AS (
      SELECT class_subject.class_section_id
      FROM class_subjects class_subject
      JOIN subjects subject
        ON subject.id = class_subject.subject_id
       AND subject.tenant_id = ${tenantId}::uuid
      JOIN actor_departments actor
        ON actor.department_id = subject.department_id
      WHERE class_subject.tenant_id = ${tenantId}::uuid

      UNION
      SELECT section.id
      FROM subject_assignments assignment
      JOIN subjects subject
        ON subject.id = assignment.subject_id
       AND subject.tenant_id = ${tenantId}::uuid
      JOIN actor_departments actor
        ON actor.department_id = subject.department_id
      JOIN class_sections section
        ON section.class_id = assignment.class_id
       AND section.tenant_id = ${tenantId}::uuid
       AND section.is_active = TRUE
      WHERE assignment.tenant_id = ${tenantId}::uuid
        AND assignment.is_active IS DISTINCT FROM FALSE

      UNION
      SELECT section.id
      FROM staff_subject_assignments assignment
      JOIN subjects subject
        ON subject.id = assignment.subject_id
       AND subject.tenant_id = ${tenantId}::uuid
      JOIN actor_departments actor
        ON actor.department_id = subject.department_id
      JOIN class_sections section
        ON section.class_id = assignment.class_id
       AND section.tenant_id = ${tenantId}::uuid
       AND section.is_active = TRUE
      WHERE assignment.tenant_id = ${tenantId}::uuid

      UNION
      SELECT section.id
      FROM (${governedClassAssignmentsSql(tenantId)}) governed
      JOIN subjects subject
        ON subject.id = governed.subject_id
       AND subject.tenant_id = ${tenantId}::uuid
      JOIN actor_departments actor
        ON actor.department_id = subject.department_id
      JOIN class_sections section
        ON section.class_id = governed.class_id
       AND section.tenant_id = ${tenantId}::uuid
       AND section.is_active = TRUE
    )
    SELECT DISTINCT
      guardian.user_id AS id,
      COALESCE(profile.full_name, guardian.first_name || ' ' || guardian.last_name)
        AS full_name
    FROM owned_sections owned
    JOIN student_enrollments enrollment
      ON enrollment.class_section_id = owned.class_section_id
     AND enrollment.tenant_id = ${tenantId}::uuid
     AND enrollment.deleted_at IS NULL
     AND enrollment.status IN ('active', 'enrolled')
    JOIN students student
      ON student.id = enrollment.student_id
     AND student.tenant_id = ${tenantId}::uuid
     AND student.deleted_at IS NULL
    JOIN student_guardians link
      ON link.student_id = student.id
     AND link.tenant_id = ${tenantId}::uuid
    JOIN guardians guardian
      ON guardian.id = link.guardian_id
     AND guardian.tenant_id = ${tenantId}::uuid
     AND guardian.user_id IS NOT NULL
    JOIN profiles profile
      ON profile.id = guardian.user_id
     AND profile.tenant_id = ${tenantId}::uuid
    WHERE guardian.user_id <> ${actorUserId}::uuid
      ${organizationSql(scope, Prisma.sql`student.organization_id`)}
      ${targetRecipientSql(targetIds, Prisma.sql`guardian.user_id`)}
      ${liveRelationshipExistsSql(
        tenantId,
        Prisma.sql`student.id`,
        Prisma.sql`student.organization_id`,
        Prisma.sql`guardian.user_id`,
        GUARDIAN_PATH_PROJECTION,
      )}
      AND EXISTS (
        SELECT 1
        FROM user_roles role_row
        WHERE role_row.user_id = guardian.user_id
          AND role_row.tenant_id = ${tenantId}::uuid
          AND LOWER(BTRIM(role_row.role)) = 'parent'
          AND (
            role_row.organization_id IS NULL
            OR role_row.organization_id = student.organization_id
          )
    )
    ORDER BY full_name NULLS LAST, guardian.user_id
    LIMIT ${recipientLimit(targetIds)}
  `);
}

/** The teacher's scope, cut to the schools where they teach now. */
function narrowedTo(
  scope: ActorOrganizationScope,
  schools: string[],
): ActorOrganizationScope {
  return {
    tenantWide: false,
    organizationIds: scope.tenantWide
      ? schools
      : scope.organizationIds.filter((id) => schools.includes(id)),
  };
}

/** Drops a teacher whose assignment at the child's school is stale. */
async function teachersStillAssigned(
  prisma: PrismaService,
  tenantId: string,
  rows: (RecipientRow & { organization_id?: string })[],
): Promise<RecipientRow[]> {
  const kept = new Map<string, RecipientRow>();
  for (const school of new Set(rows.map((row) => row.organization_id ?? ''))) {
    const here = rows.filter((row) => (row.organization_id ?? '') === school);
    const counting = await assigneesCountingAt(
      prisma,
      tenantId,
      school,
      here.map((row) => row.id),
    );
    for (const row of here) {
      if (counting.has(row.id))
        kept.set(row.id, { id: row.id, full_name: row.full_name });
    }
  }
  return [...kept.values()];
}

async function relationshipRecipientRows(
  prisma: PrismaService,
  tenantId: string,
  actorUserId: string,
  targetIds?: readonly string[],
): Promise<RecipientRow[]> {
  const rows = await resolveActorRoleRows(prisma, tenantId, actorUserId);
  const parentScope = capabilityScope(rows, [UserRole.PARENT]);
  const teacherScope = capabilityScope(rows, [UserRole.TEACHER]);
  const hodScope = capabilityScope(rows, [UserRole.HOD]);

  const queries: Array<Promise<RecipientRow[]>> = [];
  if (parentScope) {
    queries.push(
      recipientsForParent(
        prisma,
        tenantId,
        actorUserId,
        parentScope,
        targetIds,
      ).then((found) => teachersStillAssigned(prisma, tenantId, found)),
    );
  }
  // Feature 31 FR-001: a teacher counts only where they are staff now.
  const liveSchools = teacherScope
    ? await teachingSchoolsOf(prisma, tenantId, actorUserId)
    : [];
  if (teacherScope && liveSchools.length > 0) {
    queries.push(
      recipientsForTeacher(
        prisma,
        tenantId,
        actorUserId,
        narrowedTo(teacherScope, liveSchools),
        targetIds,
      ),
    );
  }
  if (hodScope) {
    queries.push(
      recipientsForHod(prisma, tenantId, actorUserId, hodScope, targetIds),
    );
  }
  return queries.length ? (await Promise.all(queries)).flat() : [];
}

/**
 * Universal relationship recipient directory for the legacy endpoint name.
 * Each capability keeps the organization from its own role row: mixed roles
 * can contribute legitimate branches but can never donate another branch's
 * school scope.
 */
export async function listRelationshipConversationRecipients(
  prisma: PrismaService,
  tenantId: string,
  actorUserId: string,
): Promise<ConversationRecipient[]> {
  return present(
    await relationshipRecipientRows(prisma, tenantId, actorUserId),
    actorUserId,
  );
}

/**
 * Authorization-only relationship probe for a bounded recipient set. Unlike
 * the UI directory, this is not alphabetically truncated at DIRECTORY_CAP:
 * its SQL is constrained to the caller-supplied active conversation audience
 * and can therefore return every authorized target without a presentation cap
 * turning a legitimate send into a false denial.
 */
export async function listAuthorizedRelationshipConversationRecipientIds(
  prisma: PrismaService,
  tenantId: string,
  actorUserId: string,
  candidateRecipientIds: readonly string[],
): Promise<string[]> {
  const targets = [
    ...new Set(candidateRecipientIds.filter((id) => id !== actorUserId)),
  ];
  if (targets.length === 0) return [];
  const targetSet = new Set(targets);
  return [
    ...new Set(
      (await relationshipRecipientRows(prisma, tenantId, actorUserId, targets))
        .map((row) => row.id)
        .filter((id) => targetSet.has(id)),
    ),
  ];
}
