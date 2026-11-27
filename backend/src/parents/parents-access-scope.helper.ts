import { ForbiddenException } from '@nestjs/common';
import { APP_ROLES, normalizeRole } from '../auth/app-roles';
import {
  ActorRoleRow,
  resolveActorRoleRows,
  scopeFromRoleRows,
} from '../common/organization-scope.helper';
import { PrismaService } from '../prisma/prisma.service';
import { ENROLLED_STATUSES } from '../students/enrollment-status';
import { identityRelationshipsEnabled } from '../identity/learner-relationship-live-set.helper';
import {
  GUARDIAN_PATH_PROJECTION,
  learnerPathAllowed,
  narrowLearnersForPath,
  PATH_NARROWING_MAX_CANDIDATES,
} from '../identity/learner-relationship-path-narrowing.helper';

const PARENT_ADMIN_ROLES: ReadonlySet<string> = new Set([APP_ROLES.ADMIN]);
const CLASS_INFO_LEADERS: ReadonlySet<string> = new Set([
  APP_ROLES.ADMIN,
  APP_ROLES.PRINCIPAL,
]);
const TEACHER_ROLES: ReadonlySet<string> = new Set([
  APP_ROLES.TEACHER,
  APP_ROLES.CLASS_TEACHER,
]);

function acceptedRows(
  rows: readonly ActorRoleRow[],
  roles: ReadonlySet<string>,
): ActorRoleRow[] {
  return rows.filter((row) => {
    const role = normalizeRole(row.role);
    return role !== null && roles.has(role);
  });
}

function rowCoversOrganization(
  row: ActorRoleRow,
  organizationId: string,
): boolean {
  const rowOrganization = row.organization_id ?? null;
  return rowOrganization === null || rowOrganization === organizationId;
}

function deny(): never {
  throw new ForbiddenException('Your role does not authorize this parent data');
}

/**
 * Parent self-access is unfiltered. An administrative bypass is derived only
 * from accepted ADMIN role rows; school A's row returns school A data only.
 */
export async function resolveParentReadOrganizationIds(
  prisma: PrismaService,
  actorUserId: string,
  parentUserId: string,
  tenantId: string,
): Promise<string[] | undefined> {
  if (!actorUserId || !parentUserId || !tenantId) return deny();
  if (actorUserId === parentUserId) return undefined;

  const adminRows = acceptedRows(
    await resolveActorRoleRows(prisma, tenantId, actorUserId),
    PARENT_ADMIN_ROLES,
  );
  if (adminRows.length === 0) return deny();
  const scope = scopeFromRoleRows(adminRows);
  if (scope.tenantWide) return undefined;
  if (scope.organizationIds.length === 0) return deny();
  return scope.organizationIds;
}

export function assertParentTargetOrganization(
  organizationIds: readonly string[] | undefined,
  targetOrganizationId: string | null | undefined,
): void {
  if (
    organizationIds &&
    (!targetOrganizationId || !organizationIds.includes(targetOrganizationId))
  ) {
    deny();
  }
}

/** Same-row capability plus an actual parent/teacher relationship. */
export async function assertStudentClassInfoAccess(
  prisma: PrismaService,
  actorUserId: string,
  tenantId: string,
  studentId: string,
): Promise<void> {
  if (!actorUserId || !tenantId || !studentId) return deny();
  const student = await prisma.students.findFirst({
    where: { id: studentId, tenant_id: tenantId, deleted_at: null },
    select: { organization_id: true },
  });
  if (!student) return deny();

  const rows = await resolveActorRoleRows(prisma, tenantId, actorUserId);
  if (
    acceptedRows(rows, CLASS_INFO_LEADERS).some((row) =>
      rowCoversOrganization(row, student.organization_id),
    )
  ) {
    return;
  }

  if (acceptedRows(rows, new Set([APP_ROLES.PARENT])).length > 0) {
    const guardian = await prisma.guardians.findFirst({
      where: {
        user_id: actorUserId,
        tenant_id: tenantId,
        student_guardians: {
          some: { student_id: studentId, tenant_id: tenantId },
        },
      },
      select: { id: true },
    });
    // FR-012 / R14: flag ON also needs a live learner_summary relationship for
    // this learner in the learner's own school; flag OFF: the link decides.
    if (
      guardian &&
      (await learnerPathAllowed(
        prisma,
        tenantId,
        [student.organization_id],
        actorUserId,
        studentId,
        GUARDIAN_PATH_PROJECTION,
      ))
    ) {
      return;
    }
  }

  const teacherRows = acceptedRows(rows, TEACHER_ROLES).filter((row) =>
    rowCoversOrganization(row, student.organization_id),
  );
  if (teacherRows.length === 0) return deny();
  const teacher = await prisma.staff.findFirst({
    where: {
      user_id: actorUserId,
      tenant_id: tenantId,
      organization_id: student.organization_id,
      deleted_at: null,
    },
    select: { id: true },
  });
  if (!teacher) return deny();
  const enrollment = await prisma.student_enrollments.findFirst({
    where: {
      student_id: studentId,
      tenant_id: tenantId,
      status: { in: ENROLLED_STATUSES },
      deleted_at: null,
    },
    select: {
      class_section_id: true,
      class_sections: { select: { class_teacher_id: true } },
    },
    orderBy: { created_at: 'desc' },
  });
  if (!enrollment) return deny();
  if (enrollment.class_sections?.class_teacher_id === teacher.id) return;
  const timetableRelationship = await prisma.timetable_entries.findFirst({
    where: {
      tenant_id: tenantId,
      class_section_id: enrollment.class_section_id,
      teacher_id: teacher.id,
    },
    select: { id: true },
  });
  if (!timetableRelationship) return deny();
}

/** Principal lookup accepts only a capability that applies in the named org. */
export async function assertSchoolPrincipalAccess(
  prisma: PrismaService,
  actorUserId: string,
  tenantId: string,
  organizationId: string,
): Promise<void> {
  if (!actorUserId || !tenantId || !organizationId) return deny();
  const rows = await resolveActorRoleRows(prisma, tenantId, actorUserId);
  const staffRoles = new Set([...CLASS_INFO_LEADERS, ...TEACHER_ROLES]);
  if (
    acceptedRows(rows, staffRoles).some((row) =>
      rowCoversOrganization(row, organizationId),
    )
  ) {
    return;
  }
  if (acceptedRows(rows, new Set([APP_ROLES.PARENT])).length === 0) {
    return deny();
  }
  const linked = await prisma.guardians.findFirst({
    where: {
      user_id: actorUserId,
      tenant_id: tenantId,
      student_guardians: {
        some: {
          tenant_id: tenantId,
          students: { organization_id: organizationId, deleted_at: null },
        },
      },
    },
    select: { id: true },
  });
  if (!linked) return deny();
  if (!identityRelationshipsEnabled()) return;
  if (
    !(await liveLinkedLearnerInOrganization(
      prisma,
      actorUserId,
      tenantId,
      organizationId,
    ))
  ) {
    return deny();
  }
}

/**
 * FR-012 / R14 (flag ON only): at least one legacy-linked learner of the
 * parent in this school still has a live learner_summary relationship there.
 */
async function liveLinkedLearnerInOrganization(
  prisma: PrismaService,
  actorUserId: string,
  tenantId: string,
  organizationId: string,
): Promise<boolean> {
  const links = await prisma.student_guardians.findMany({
    where: {
      tenant_id: tenantId,
      guardians: { tenant_id: tenantId, user_id: actorUserId },
      students: {
        tenant_id: tenantId,
        organization_id: organizationId,
        deleted_at: null,
      },
    },
    select: { student_id: true },
    orderBy: { student_id: 'asc' },
    take: PATH_NARROWING_MAX_CANDIDATES,
  });
  const kept = await narrowLearnersForPath(
    prisma,
    tenantId,
    [organizationId],
    actorUserId,
    links.map((link) => link.student_id),
    GUARDIAN_PATH_PROJECTION,
  );
  return kept.length > 0;
}
