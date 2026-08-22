import {
  createdAtCursorArgs,
  type CreatedAtCursor,
} from '../common/keyset-pagination.helper';
import {
  assertMaterializationWithinLimit,
  materializedPageWeight,
} from '../common/materialization-limit.helper';
import { PrismaService } from '../prisma/prisma.service';

const PAGE_SIZE = 1000;

async function exhaustIdPages<T extends { id: string }>(
  read: (page: {
    cursor?: { id: string };
    skip?: number;
    take: number;
    orderBy: { id: 'asc' };
  }) => Promise<T[]>,
  nestedRowWeight: (row: T) => number = () => 0,
): Promise<T[]> {
  const complete: T[] = [];
  let materializedRows = 0;
  let cursor: CreatedAtCursor | null = null;
  for (;;) {
    const rows = await read({
      ...createdAtCursorArgs(cursor),
      take: PAGE_SIZE,
      orderBy: { id: 'asc' },
    });
    const incomingRows = materializedPageWeight(rows, nestedRowWeight);
    assertMaterializationWithinLimit(
      materializedRows,
      incomingRows,
      'predictive-analytics completeness read',
    );
    materializedRows += incomingRows;
    complete.push(...rows);
    if (rows.length < PAGE_SIZE) return complete;
    cursor = { id: rows[rows.length - 1].id };
  }
}

export function loadPredictiveGradeRows(
  prisma: PrismaService,
  tenantId: string,
  studentId: string,
) {
  // INV-TRUTH-004: month/subject averages require the complete grade history;
  // a fixed sample changes both averages and which periods exist.
  return exhaustIdPages(
    (page) =>
      prisma.grades.findMany({
        // prisma-scan-allow-unbounded: `...page` is a bounded take:1000 keyset
        // page; INV-TRUTH-004 requires exhausting it before the reduction.
        where: { tenant_id: tenantId, student_id: studentId, deleted_at: null },
        select: {
          id: true,
          percentage: true,
          marks_obtained: true,
          max_marks: true,
          created_at: true,
          subjects: { select: { name: true } },
        },
        ...page,
      }),
    (row) => Number(Boolean(row.subjects)),
  );
}

export function loadPredictiveAttendanceRows(
  prisma: PrismaService,
  tenantId: string,
  studentId: string,
) {
  // INV-TRUTH-004: rates, frequent weekdays, and absence streaks are reductions
  // over all attendance rows, so follow pages until completeness is explicit.
  return exhaustIdPages((page) =>
    prisma.attendance.findMany({
      // prisma-scan-allow-unbounded: `...page` is a bounded take:1000 keyset
      // page; INV-TRUTH-004 requires exhausting it before the reduction.
      where: { tenant_id: tenantId, student_id: studentId },
      select: { id: true, date: true, status: true },
      ...page,
    }),
  );
}
