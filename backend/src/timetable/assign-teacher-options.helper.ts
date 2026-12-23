/**
 * Feature 31 FR-047: the choices for POST /timetables/assign-teacher. Backend
 * Prisma bypasses RLS, so every query here carries the tenant and the granted
 * schools, and a cursor is looked up under the same predicate as its list.
 */
import { NotFoundException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { SCHOOL_ROLES } from '../auth/role-grants/first-school-role.catalogue';
import { isStaffMemberOfSchool } from '../auth/role-grants/school-capability-holding.helper';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { startOfTenantLocalDay } from '../common/tenant-timezone.util';
import type { PrismaService } from '../prisma/prisma.service';
import type {
  AssignableSectionPageDto,
  AssignableSubjectPageDto,
  AssignableTeacherDto,
  AssignableTeacherPageDto,
  ClassSubjectAssignmentPageDto,
} from './dto/assign-teacher-options.dto';
import {
  classSectionOrganizationWhere,
  subjectOrganizationWhere,
} from './timetable-organization-scope.helper';

const PAGE = 100;
const TEACHER_PAGE = 50;

const beyond = (id: string | undefined) => (id ? { id: { gt: id } } : {});

/** One page by id; a cursor naming no row of this list yields an empty page. */
async function keyset<Row extends { id: string }>(
  after: string | undefined,
  find: (id: string) => Promise<unknown>,
  read: () => Promise<Row[]>,
): Promise<{ rows: Row[]; next_cursor: string | null }> {
  if (after && !(await find(after))) return { rows: [], next_cursor: null };
  const rows = await read();
  return {
    rows: rows.slice(0, PAGE),
    next_cursor: rows.length > PAGE ? rows[PAGE - 1].id : null,
  };
}

/** An active section of a granted school in the current academic year. */
function currentSectionWhere(
  tenantId: string,
  scope: ActorOrganizationScope,
): Prisma.class_sectionsWhereInput {
  return {
    tenant_id: tenantId,
    is_active: true,
    AND: [
      classSectionOrganizationWhere(scope),
      {
        // A section's own year decides; without one, its class's year does.
        OR: [
          { academic_years: { is: { is_current: true } } },
          {
            academic_year_id: null,
            classes: { is: { academic_years: { is_current: true } } },
          },
        ],
      },
    ],
  };
}

export async function listAssignableSections(
  prisma: PrismaService,
  tenantId: string,
  scope: ActorOrganizationScope,
  after?: string,
): Promise<AssignableSectionPageDto> {
  const where = currentSectionWhere(tenantId, scope);
  const { rows, next_cursor } = await keyset(
    after,
    (id) =>
      prisma.class_sections.findFirst({
        where: { AND: [where, { id }] },
        select: { id: true },
      }),
    () =>
      prisma.class_sections.findMany({
        where: { AND: [where, beyond(after)] },
        select: { id: true, name: true, classes: { select: { name: true } } },
        orderBy: { id: 'asc' },
        take: PAGE + 1,
      }),
  );
  return {
    items: rows.map((row) => ({
      classId: row.id,
      sectionName: row.name,
      className: row.classes?.name ?? null,
    })),
    next_cursor,
  };
}

/** Subjects have no academic year: every active one the write accepts. */
export async function listAssignableSubjects(
  prisma: PrismaService,
  tenantId: string,
  scope: ActorOrganizationScope,
  after?: string,
): Promise<AssignableSubjectPageDto> {
  const where: Prisma.subjectsWhereInput = {
    tenant_id: tenantId,
    is_active: true,
    AND: [subjectOrganizationWhere(scope)],
  };
  const { rows, next_cursor } = await keyset(
    after,
    (id) =>
      prisma.subjects.findFirst({
        where: { AND: [where, { id }] },
        select: { id: true },
      }),
    () =>
      prisma.subjects.findMany({
        where: { AND: [where, beyond(after)] },
        select: { id: true, name: true, code: true },
        orderBy: { id: 'asc' },
        take: PAGE + 1,
      }),
  );
  return {
    items: rows.map(({ id, name, code }) => ({ subjectId: id, name, code })),
    next_cursor,
  };
}

/**
 * The staff of one section's school. The grant rows are only the candidates;
 * the shared reader decides each person. The cursor is the last candidate
 * examined, so a page never repeats or skips one.
 */
export async function listAssignableTeachers(
  prisma: PrismaService,
  tenantId: string,
  scope: ActorOrganizationScope,
  classSectionId: string,
  after?: string,
): Promise<AssignableTeacherPageDto> {
  const section = await prisma.class_sections.findFirst({
    where: {
      AND: [currentSectionWhere(tenantId, scope), { id: classSectionId }],
    },
    select: {
      classes: { select: { organization_id: true } },
      programs: { select: { organization_id: true } },
    },
  });
  const schoolId = [
    section?.classes?.organization_id,
    section?.programs?.organization_id,
  ].find((id) => !!id && scope.organizationIds.includes(id));
  if (!schoolId) throw new NotFoundException('Class section not found');

  const candidates: Prisma.access_grantsWhereInput = {
    tenant_id: tenantId,
    organization_id: schoolId,
    scope_kind: 'SCHOOL',
    role: { in: [...SCHOOL_ROLES] },
  };
  const items: AssignableTeacherDto[] = [];
  if (
    after &&
    !(await prisma.access_grants.findFirst({
      where: { ...candidates, principal_id: after },
      select: { id: true },
    }))
  )
    return { items, next_cursor: null };

  const now = new Date();
  let cursor = after;
  for (;;) {
    const batch = await prisma.access_grants.findMany({
      where: {
        ...candidates,
        ...(cursor ? { principal_id: { gt: cursor } } : {}),
      },
      distinct: ['principal_id'],
      select: { principal_id: true },
      orderBy: { principal_id: 'asc' },
      take: TEACHER_PAGE,
    });
    // The write stores the account id, so only an account can be offered.
    const accounts = await prisma.public_users.findMany({
      where: {
        id: { in: batch.map((row) => row.principal_id) },
        tenant_id: tenantId,
        deleted_at: null,
      },
      select: { id: true, first_name: true, last_name: true },
      take: TEACHER_PAGE,
    });
    for (const { principal_id } of batch) {
      if (items.length === TEACHER_PAGE) return { items, next_cursor: cursor! };
      cursor = principal_id;
      const account = accounts.find((row) => row.id === principal_id);
      if (
        account &&
        (await isStaffMemberOfSchool(
          tenantId,
          schoolId,
          principal_id,
          now,
          prisma,
        ))
      )
        items.push({
          userId: principal_id,
          displayName: `${account.first_name} ${account.last_name}`,
        });
    }
    if (batch.length < TEACHER_PAGE) return { items, next_cursor: null };
  }
}

/** The stored teacher of each class subject of the current sections in scope. */
export async function listClassSubjectAssignments(
  prisma: PrismaService,
  tenantId: string,
  scope: ActorOrganizationScope,
  after?: string,
): Promise<ClassSubjectAssignmentPageDto> {
  // Same last-day boundary as the teacher journeys (feature 31 FR-002).
  const today = await startOfTenantLocalDay(prisma, tenantId);
  const where: Prisma.class_subjectsWhereInput = {
    tenant_id: tenantId,
    teacher_id: { not: null },
    class_sections: currentSectionWhere(tenantId, scope),
    OR: [{ effective_to: null }, { effective_to: { gte: today } }],
  };
  const { rows, next_cursor } = await keyset(
    after,
    (id) =>
      prisma.class_subjects.findFirst({
        where: { AND: [where, { id }] },
        select: { id: true },
      }),
    () =>
      prisma.class_subjects.findMany({
        where: { AND: [where, beyond(after)] },
        select: {
          id: true,
          class_section_id: true,
          subject_id: true,
          teacher_id: true,
          class_sections: {
            select: { name: true, classes: { select: { name: true } } },
          },
          subjects: { select: { name: true } },
          users: { select: { first_name: true, last_name: true } },
        },
        orderBy: { id: 'asc' },
        take: PAGE + 1,
      }),
  );
  return {
    items: rows.map((row) => ({
      id: row.id,
      classId: row.class_section_id,
      sectionName: row.class_sections.name,
      className: row.class_sections.classes?.name ?? null,
      subjectId: row.subject_id,
      subjectName: row.subjects.name,
      userId: row.teacher_id!,
      displayName: `${row.users!.first_name} ${row.users!.last_name}`,
    })),
    next_cursor,
  };
}
