import {
  createdAtCursorArgs,
  type CreatedAtCursor,
} from '../common/keyset-pagination.helper';
import { Prisma } from '@prisma/client';
import {
  assertMaterializationWithinLimit,
  materializedPageWeight,
} from '../common/materialization-limit.helper';
import { PrismaService } from '../prisma/prisma.service';

export interface CompleteReadPage {
  cursor?: { id: string };
  skip?: number;
  take: number;
  orderBy: { id: 'asc' };
}

const COMPLETE_READ_PAGE_SIZE = 500;

/**
 * Exhaust a stable id-keyset query whose result will be aggregated as a whole.
 * INV-TRUTH-004: an individual `take` page is never authoritative; every cursor
 * is followed until a short page proves the complete tenant-scoped set was read.
 */
export async function exhaustIdCursorPages<T extends { id: string }>(
  readPage: (page: CompleteReadPage) => Promise<T[]>,
  nestedRowWeight: (row: T) => number = () => 0,
): Promise<T[]> {
  const complete: T[] = [];
  let materializedRows = 0;
  let cursor: CreatedAtCursor | null = null;

  for (;;) {
    const rows = await readPage({
      ...createdAtCursorArgs(cursor),
      take: COMPLETE_READ_PAGE_SIZE,
      orderBy: { id: 'asc' },
    });
    const incomingRows = materializedPageWeight(rows, nestedRowWeight);
    assertMaterializationWithinLimit(
      materializedRows,
      incomingRows,
      'grade completeness read',
    );
    materializedRows += incomingRows;
    complete.push(...rows);
    if (rows.length < COMPLETE_READ_PAGE_SIZE) return complete;
    cursor = { id: rows[rows.length - 1].id };
  }
}

/**
 * Complete course-grade history used by the authoritative cumulative GPA.
 * FR-007: `publishedOnly` restricts the read to published results (the publication
 * element of the GPA rule); projections pass it, so an unpublished row never counts.
 */
export function loadCompleteGpaRows(
  prisma: PrismaService,
  tenantId: string,
  studentId: string,
  options: {
    publishedOnly?: boolean;
    /** INV-TENANCY-013: the caller's school predicate on the learner. */
    students?: Prisma.studentsWhereInput;
  } = {},
) {
  // INV-TRUTH-004: GPA is a reduction over every enrollment, so a short page is
  // the only completion signal; the old fixed 1000-row cap biased the result.
  return exhaustIdCursorPages(
    (page) =>
      prisma.student_course_enrollments.findMany({
        // prisma-scan-allow-unbounded: page always supplies take:500 + id cursor.
        where: {
          tenant_id: tenantId,
          student_id: studentId,
          grade: { not: null },
          ...(options.publishedOnly ? { published_at: { not: null } } : {}),
          ...(options.students ? { students: options.students } : {}),
        },
        select: {
          id: true,
          grade: true,
          credits_earned: true,
          semester_id: true,
          course_id: true,
          status: true,
          enrollment_date: true,
          created_at: true,
          courses: { select: { credit_hours: true } },
        },
        ...page,
      }),
    (row) => Number(Boolean(row.courses)),
  );
}
