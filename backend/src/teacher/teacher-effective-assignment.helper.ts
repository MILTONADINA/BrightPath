import { ForbiddenException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import {
  roleRowsAuthorizingCapabilities,
  resolveActorRoleRows,
  scopeFromRoleRows,
  type ActorOrganizationScope,
  type ActorRoleRow,
} from '../common/organization-scope.helper';
import { startOfTenantLocalDay } from '../common/tenant-timezone.util';
import { PrismaService } from '../prisma/prisma.service';
import type { TeacherCaller } from './teacher-caller';
import { grantOnlyTeachingSchools } from './teaching-assignee.helper';

const ASSIGNMENT_SECTION_SELECT = {
  id: true,
  class_id: true,
  name: true,
  class_teacher_id: true,
  grade_levels: { select: { name: true } },
  programs: { select: { organization_id: true } },
  classes: {
    select: { organization_id: true, class_teacher_id: true },
  },
  _count: {
    select: { student_enrollments: { where: { deleted_at: null } } },
  },
} satisfies Prisma.class_sectionsSelect;

const ASSIGNMENT_SUBJECT_SELECT = {
  id: true,
  name: true,
  code: true,
  category: true,
} satisfies Prisma.subjectsSelect;

export interface EffectiveTeachingAssignment {
  classSectionId: string;
  parentClassId: string | null;
  subjectId: string;
  organizationId: string | null;
  classSection: {
    id: string;
    class_id: string | null;
    name: string;
    class_teacher_id: string | null;
    grade_levels: { name: string } | null;
    programs: { organization_id: string | null } | null;
    classes: {
      organization_id: string;
      class_teacher_id: string | null;
    } | null;
    _count: { student_enrollments: number };
  };
  subject: {
    id: string;
    name: string;
    code: string;
    category: string | null;
  };
}

export interface TeachingTarget {
  classSectionId: string | null;
  parentClassId: string | null;
  organizationId: string | null;
}

const EMPTY_SCOPE: ActorOrganizationScope = {
  tenantWide: false,
  organizationIds: [],
};

/** Only the role rows that authorized this route may contribute school scope. */
export async function resolveTeacherCallerRoleRows(
  prisma: PrismaService,
  tenantId: string,
  caller: TeacherCaller,
): Promise<ActorRoleRow[]> {
  if (caller.roleRows) return caller.roleRows;
  return roleRowsAuthorizingCapabilities(
    await resolveActorRoleRows(prisma, tenantId, caller.userId),
    caller.roles ?? [],
  );
}

export async function teacherScopeForCapabilities(
  prisma: PrismaService,
  tenantId: string,
  caller: TeacherCaller,
  capabilities: readonly string[],
): Promise<ActorOrganizationScope> {
  const rows = roleRowsAuthorizingCapabilities(
    await resolveTeacherCallerRoleRows(prisma, tenantId, caller),
    capabilities,
  );
  return rows.length ? scopeFromRoleRows(rows) : EMPTY_SCOPE;
}

export function classSectionScopeWhere(
  scope: ActorOrganizationScope | undefined,
): Prisma.class_sectionsWhereInput {
  if (!scope?.tenantWide) {
    const ids = scope?.organizationIds ?? [];
    return {
      OR: [
        { classes: { organization_id: { in: ids } } },
        { programs: { organization_id: { in: ids } } },
      ],
    };
  }
  return {};
}

export function parentClassScopeWhere(
  scope: ActorOrganizationScope,
): Prisma.classesWhereInput {
  return scope.tenantWide
    ? {}
    : { organization_id: { in: scope.organizationIds } };
}

function normalizeAssignment(row: {
  class_section_id: string;
  subject_id: string;
  class_sections?: Partial<EffectiveTeachingAssignment['classSection']>;
  subjects?: Partial<EffectiveTeachingAssignment['subject']>;
}): EffectiveTeachingAssignment | null {
  const section = row.class_sections ?? {};
  const organizationId =
    section.classes?.organization_id ??
    section.programs?.organization_id ??
    null;
  if (!row.class_section_id || !row.subject_id) {
    return null;
  }
  const classSection = {
    id: section.id ?? row.class_section_id,
    class_id: section.class_id ?? null,
    name: section.name ?? '',
    class_teacher_id: section.class_teacher_id ?? null,
    grade_levels: section.grade_levels ?? null,
    programs: section.programs ?? null,
    classes: section.classes ?? null,
    _count: section._count ?? { student_enrollments: 0 },
  };
  const subject = {
    id: row.subjects?.id ?? row.subject_id,
    name: row.subjects?.name ?? '',
    code: row.subjects?.code ?? '',
    category: row.subjects?.category ?? null,
  };
  return {
    classSectionId: row.class_section_id,
    parentClassId: classSection.class_id,
    subjectId: row.subject_id,
    organizationId,
    classSection,
    subject,
  };
}

/**
 * The canonical current teaching relationship used by both discovery and
 * authorization. It is the union of class_subjects and entries in a currently
 * effective, active timetable; historical timetable rows never authorize.
 */
export async function loadEffectiveTeachingAssignments(
  prisma: PrismaService,
  tenantId: string,
  userId: string,
  scope?: ActorOrganizationScope,
): Promise<EffectiveTeachingAssignment[]> {
  const staff = await prisma.staff.findFirst({
    where: { user_id: userId, tenant_id: tenantId, deleted_at: null },
    select: { id: true },
  });
  const scopedSection = classSectionScopeWhere(scope);
  // FR-002: a subject assignment past its effective_to no longer authorizes the
  // teacher (inclusive on the last day, same boundary as the timetable path).
  const today = await startOfTenantLocalDay(prisma, tenantId);
  const classSubjects = await prisma.class_subjects.findMany({
    // prisma-scan-allow-unbounded: INV-AUTHZ-021 needs the caller's complete
    // current relationship set; the actor+tenant+school predicates bound it.
    where: {
      tenant_id: tenantId,
      teacher_id: userId,
      class_sections: scopedSection,
      OR: [{ effective_to: null }, { effective_to: { gte: today } }],
    },
    select: {
      class_section_id: true,
      subject_id: true,
      class_sections: { select: ASSIGNMENT_SECTION_SELECT },
      subjects: { select: ASSIGNMENT_SUBJECT_SELECT },
    },
  });
  const effectiveDate = staff ? today : null;
  const timetable = staff
    ? await prisma.timetable_entries.findMany({
        // prisma-scan-allow-unbounded: INV-AUTHZ-021 requires the complete
        // effective assignment set; a page could omit a legitimate co-teacher.
        where: {
          tenant_id: tenantId,
          teacher_id: staff.id,
          class_sections: scopedSection,
          timetables: {
            tenant_id: tenantId,
            is_active: true,
            effective_from: { lte: effectiveDate! },
            OR: [
              { effective_to: null },
              { effective_to: { gte: effectiveDate! } },
            ],
          },
        },
        select: {
          class_section_id: true,
          subject_id: true,
          class_sections: { select: ASSIGNMENT_SECTION_SELECT },
          subjects: { select: ASSIGNMENT_SUBJECT_SELECT },
        },
      })
    : [];
  const deduped = new Map<string, EffectiveTeachingAssignment>();
  for (const row of [...classSubjects, ...timetable]) {
    const normalized = normalizeAssignment(row);
    if (!normalized) continue;
    const key = `${normalized.classSectionId}\0${normalized.subjectId}`;
    if (!deduped.has(key)) deduped.set(key, normalized);
  }
  const found = [...deduped.values()];
  if (staff) return found;
  // A person with no staff row: only schools where their staff grant is live.
  const live = await grantOnlyTeachingSchools(prisma, tenantId, userId);
  if (live === null) return found;
  return found.filter(
    (row) => row.organizationId !== null && live.includes(row.organizationId),
  );
}

/** Resolve a UUID that may name either class_sections.id or parent classes.id. */
export async function resolveTeachingTarget(
  prisma: PrismaService,
  tenantId: string,
  classReferenceId: string,
): Promise<TeachingTarget> {
  const section = await prisma.class_sections.findFirst({
    where: { id: classReferenceId, tenant_id: tenantId },
    select: {
      id: true,
      class_id: true,
      classes: { select: { organization_id: true } },
      programs: { select: { organization_id: true } },
    },
  });
  if (section) {
    return {
      classSectionId: section.id,
      parentClassId: section.class_id,
      organizationId:
        section.classes?.organization_id ??
        section.programs?.organization_id ??
        null,
    };
  }
  const parent = await prisma.classes.findFirst({
    where: { id: classReferenceId, tenant_id: tenantId },
    select: { id: true, organization_id: true },
  });
  if (parent) {
    return {
      classSectionId: null,
      parentClassId: parent.id,
      organizationId: parent.organization_id,
    };
  }
  throw new ForbiddenException('Class is outside the caller tenant');
}

export function assignmentMatchesTarget(
  assignment: EffectiveTeachingAssignment,
  target: TeachingTarget,
  subjectId?: string,
): boolean {
  if (subjectId && assignment.subjectId !== subjectId) return false;
  return target.classSectionId
    ? assignment.classSectionId === target.classSectionId
    : assignment.parentClassId === target.parentClassId;
}

/** Sections whose families a teacher may contact, including homeroom-only rows. */
export async function loadTeacherAudienceSectionIds(
  prisma: PrismaService,
  tenantId: string,
  userId: string,
  scope: ActorOrganizationScope,
): Promise<string[]> {
  const [assignments, staff] = await Promise.all([
    loadEffectiveTeachingAssignments(prisma, tenantId, userId, scope),
    prisma.staff.findFirst({
      where: { user_id: userId, tenant_id: tenantId, deleted_at: null },
      select: { id: true },
    }),
  ]);
  const homerooms = staff
    ? await prisma.class_sections.findMany({
        // prisma-scan-allow-unbounded: the complete caller-owned homeroom set
        // is an authorization boundary for parent contact discovery.
        where: {
          tenant_id: tenantId,
          is_active: true,
          ...classSectionScopeWhere(scope),
          OR: [
            { class_teacher_id: staff.id },
            { classes: { class_teacher_id: staff.id } },
          ],
        },
        select: { id: true },
      })
    : [];
  return [
    ...new Set([
      ...assignments.map(({ classSectionId }) => classSectionId),
      ...homerooms.map(({ id }) => id),
    ]),
  ];
}
