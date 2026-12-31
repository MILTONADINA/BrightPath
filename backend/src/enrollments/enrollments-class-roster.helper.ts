/**
 * The two class roster lists (Q-10, split from EnrollmentsListsService).
 *
 * A "currently enrolled" roster must match BOTH the canonical 'enrolled' and
 * the legacy 'active' value (see enrollment-status.ts): an exact single literal
 * silently drops rows written by the other path and empties the roster
 * (breaking report-card generation). Explicit non-enrolled statuses
 * ('withdrawn'|'transferred'|'completed') keep their exact filter.
 *
 * Members of the section are listed by feature 96 FR-016.b.
 */
import type { Prisma } from '@prisma/client';
import { readCompleteSet } from '../common/complete-read.helper';
import { studentReadRelation } from '../common/student-relation-scope.helper';
import { type PageWindow, pageWindow } from '../common/dto/page-window.dto';
import type { PrismaService } from '../prisma/prisma.service';
import { enrollmentStatusWhere } from '../students/enrollment-status';
import {
  andNotOwned,
  asEnrolment,
  membershipList,
  splitWindow,
} from './enrollments-lists-membership.helper';
import {
  CLASS_SECTION_REF_SELECT,
  STUDENT_REF_SELECT,
} from './enrollments-list-selects';

export interface ClassRosterRequest {
  tenantId: string;
  readScope: Prisma.studentsWhereInput;
  classSectionId: string;
  status: string;
  window?: PageWindow;
}

/**
 * The name-ordered class roster with members: the section's stored rows are read
 * completely so that one page of the merged order is exact.
 */
export async function pageByLastName<
  T extends { id: string; students: { last_name: string } },
>(
  members: T[],
  readStored: (take: number, cursorId: string | null) => Promise<T[]>,
  skip: number,
  take: number,
): Promise<T[]> {
  const stored = await readCompleteSet('class section roster', readStored, {
    pageSize: 500,
    ceiling: 50_000,
  });
  return [...members, ...stored]
    .sort(
      (a, b) =>
        a.students.last_name.localeCompare(b.students.last_name) ||
        a.id.localeCompare(b.id),
    )
    .slice(skip, skip + take);
}

export async function classRoster(
  prisma: PrismaService,
  request: ClassRosterRequest,
) {
  const { tenantId, readScope, classSectionId, status, window } = request;
  const pageSlice = pageWindow(window?.page, window?.limit);
  const members = await membershipList(prisma, {
    tenantId,
    readScope,
    classSectionId,
    status,
  });
  const query = {
    where: {
      ...andNotOwned(members),
      deleted_at: null,
      class_section_id: classSectionId,
      status: enrollmentStatusWhere(status),
      tenant_id: tenantId,
      ...studentReadRelation(tenantId, readScope),
    },
    include: { students: { select: STUDENT_REF_SELECT } },
    orderBy: [
      { students: { last_name: 'asc' as const } },
      { id: 'asc' as const },
    ],
  };
  if (members.rows.length === 0) {
    const stored = await prisma.student_enrollments.findMany({
      ...query,
      skip: pageSlice.skip,
      take: pageSlice.take,
    });
    return asEnrolment(stored);
  }
  return pageByLastName(
    members.rows,
    async (take, cursorId) =>
      asEnrolment(
        await prisma.student_enrollments.findMany({
          ...query,
          take,
          ...(cursorId ? { cursor: { id: cursorId }, skip: 1 } : {}),
        }),
      ),
    pageSlice.skip,
    pageSlice.take,
  );
}

export async function classRosterDetailed(
  prisma: PrismaService,
  request: ClassRosterRequest,
) {
  const { tenantId, readScope, classSectionId, status, window } = request;
  const pageSlice = pageWindow(window?.page, window?.limit);
  const members = await membershipList(prisma, {
    tenantId,
    readScope,
    classSectionId,
    status,
  });
  const slice = splitWindow(members.rows, pageSlice.skip, pageSlice.take);
  const stored = await prisma.student_enrollments.findMany({
    where: {
      ...andNotOwned(members),
      deleted_at: null,
      class_section_id: classSectionId,
      status: enrollmentStatusWhere(status),
      tenant_id: tenantId,
      ...studentReadRelation(tenantId, readScope),
    },
    include: {
      students: {
        select: {
          ...STUDENT_REF_SELECT,
          profiles: { select: { full_name: true } },
        },
      },
      class_sections: { select: CLASS_SECTION_REF_SELECT },
    },
    orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
    skip: slice.skip,
    take: slice.take,
  });
  return [...slice.rows, ...asEnrolment(stored)];
}
