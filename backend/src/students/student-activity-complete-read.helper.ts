import {
  createdAtCursorArgs,
  type CreatedAtCursor,
} from '../common/keyset-pagination.helper';
import {
  assertMaterializationWithinLimit,
  materializedPageWeight,
} from '../common/materialization-limit.helper';
import { PrismaService } from '../prisma/prisma.service';

const SOURCE_PAGE_SIZE = 50;

interface ActivityScope {
  tenant_id: string;
  student_id: string;
}

interface IdPage {
  cursor?: { id: string };
  skip?: number;
  take: number;
  orderBy: { id: 'asc' };
}

async function exhaustSource<T extends { id: string }>(
  read: (page: IdPage) => Promise<T[]>,
  nestedRowWeight: (row: T) => number = () => 0,
): Promise<T[]> {
  const complete: T[] = [];
  let materializedRows = 0;
  let cursor: CreatedAtCursor | null = null;

  for (;;) {
    const rows = await read({
      ...createdAtCursorArgs(cursor),
      take: SOURCE_PAGE_SIZE,
      orderBy: { id: 'asc' },
    });
    const incomingRows = materializedPageWeight(rows, nestedRowWeight);
    assertMaterializationWithinLimit(
      materializedRows,
      incomingRows,
      'student activity source',
    );
    materializedRows += incomingRows;
    complete.push(...rows);
    if (rows.length < SOURCE_PAGE_SIZE) return complete;
    cursor = { id: rows[rows.length - 1].id };
  }
}

/** Load every candidate before computing the cross-table newest-100 feed. */
export async function loadCompleteStudentActivitySources(
  prisma: PrismaService,
  scope: ActivityScope,
  learnerOnly = false,
) {
  // INV-TRUTH-004: independent 50-row source caps cannot prove the merged top
  // 100; each stable cursor is exhausted before the final timestamp ordering.
  // F-1 containment: a learner-only session reads no legacy grade row (feature
  // 01 FR-014, O-01-2); attendance and payments are unchanged.
  const [grades, attendance, payments] = await Promise.all([
    learnerOnly
      ? Promise.resolve([])
      : exhaustSource(
          (page) =>
            prisma.grades.findMany({
              // prisma-scan-allow-unbounded: `...page` supplies take:50 + id cursor.
              where: {
                ...scope,
                deleted_at: null,
                // Prisma runs with service_role, so a legacy FK pointing at a
                // subject from another tenant must not become a name oracle.
                subjects: { is: { tenant_id: scope.tenant_id } },
              },
              select: {
                id: true,
                marks_obtained: true,
                max_marks: true,
                letter_grade: true,
                created_at: true,
                subjects: { select: { name: true } },
              },
              ...page,
            }),
          (row) => Number(Boolean(row.subjects)),
        ),
    exhaustSource((page) =>
      prisma.attendance.findMany({
        // prisma-scan-allow-unbounded: `...page` supplies take:50 + id cursor.
        where: scope,
        select: { id: true, status: true, date: true, created_at: true },
        ...page,
      }),
    ),
    exhaustSource((page) =>
      prisma.payments.findMany({
        // prisma-scan-allow-unbounded: `...page` supplies take:50 + id cursor.
        where: { ...scope, deleted_at: null },
        select: {
          id: true,
          amount: true,
          currency: true,
          payment_method: true,
          payment_date: true,
          created_at: true,
        },
        ...page,
      }),
    ),
  ]);

  return { grades, attendance, payments };
}
