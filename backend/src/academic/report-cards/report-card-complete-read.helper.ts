import { Prisma } from '@prisma/client';
import {
  createdAtCursorArgs,
  type CreatedAtCursor,
} from '../../common/keyset-pagination.helper';
import {
  assertMaterializationWithinLimit,
  materializedPageWeight,
} from '../../common/materialization-limit.helper';
import {
  effectiveEntry,
  latestCorrection,
  REGISTER_CORRECTIONS,
} from '../../attendance/attendance-effective-mark.helper';
import { requireAppliedSchema } from '../../common/pending-schema.helper';
import { PrismaService } from '../../prisma/prisma.service';
import { SUBJECT_APPLIED_SELECT } from '../../common/applied-schema-selects';

export const REPORT_CARD_ROSTER_BATCH_SIZE = 500;
const GRADE_PAGE_SIZE = 500;
const ATTENDANCE_PAGE_SIZE = 1000;

interface IdPage {
  cursor?: { id: string };
  skip?: number;
  take: number;
  orderBy: { id: 'asc' };
}

const enrollmentInclude = {
  students: {
    select: {
      id: true,
      first_name: true,
      last_name: true,
      admission_number: true,
      // ADR-006: the roster's cards are lettered by each learner's own school.
      organization_id: true,
    },
  },
  class_sections: { select: { name: true } },
} satisfies Prisma.student_enrollmentsInclude;

export type ReportCardEnrollment = Prisma.student_enrollmentsGetPayload<{
  include: typeof enrollmentInclude;
}>;

async function exhaustIdPages<T extends { id: string }>(
  pageSize: number,
  read: (page: IdPage) => Promise<T[]>,
  nestedRowWeight: (row: T) => number = () => 0,
): Promise<T[]> {
  const complete: T[] = [];
  let materializedRows = 0;
  let cursor: CreatedAtCursor | null = null;

  for (;;) {
    const rows = await read({
      ...createdAtCursorArgs(cursor),
      take: pageSize,
      orderBy: { id: 'asc' },
    });
    const incomingRows = materializedPageWeight(rows, nestedRowWeight);
    assertMaterializationWithinLimit(
      materializedRows,
      incomingRows,
      'report-card completeness read',
    );
    materializedRows += incomingRows;
    complete.push(...rows);
    if (rows.length < pageSize) return complete;
    cursor = { id: rows[rows.length - 1].id };
  }
}

/** Complete active roster for an endpoint whose return type has no pagination. */
export function loadCompleteReportCardRoster(
  prisma: PrismaService,
  where: Prisma.student_enrollmentsWhereInput,
): Promise<ReportCardEnrollment[]> {
  // INV-TRUTH-004: a full-class PDF response cannot treat a 500-row roster
  // page as the class total; exhaust its stable cursor before rendering.
  return exhaustIdPages(
    REPORT_CARD_ROSTER_BATCH_SIZE,
    (page) =>
      prisma.student_enrollments.findMany({
        // prisma-scan-allow-unbounded: `...page` supplies take:500 + id cursor.
        where,
        include: enrollmentInclude,
        ...page,
      }),
    (row) =>
      Number(Boolean(row.students)) + Number(Boolean(row.class_sections)),
  );
}

/** Complete released grade set used to calculate authoritative card averages. */
export function loadCompleteReportCardGrades(
  prisma: PrismaService,
  where: Prisma.gradesWhereInput,
) {
  // INV-TRUTH-004: weighted subject and overall grades are reductions over the
  // complete released set, so a short cursor page is the completion signal.
  return exhaustIdPages(
    GRADE_PAGE_SIZE,
    (page) =>
      prisma.grades.findMany({
        // prisma-scan-allow-unbounded: `...page` supplies take:500 + id cursor.
        where,
        include: {
          subjects: { select: SUBJECT_APPLIED_SELECT },
          // assessments.deleted_at ships only in the unapplied
          // 20261018020000_assessment_soft_delete.sql; project it out until then.
          assessments: { omit: { deleted_at: true } },
        },
        ...page,
      }),
    (row) => Number(Boolean(row.subjects)) + Number(Boolean(row.assessments)),
  );
}

/** Complete attendance set used to calculate authoritative card totals. */
export async function loadCompleteReportCardAttendance(
  prisma: PrismaService,
  where: Prisma.attendance_entriesWhereInput & { tenant_id: string },
) {
  // INV-TRUTH-004: present/absent/total are reductions over every term entry;
  // exhaust the stable cursor rather than declaring 1000 rows complete.
  const entries = await exhaustIdPages(ATTENDANCE_PAGE_SIZE, (page) =>
    requireAppliedSchema(...REGISTER_CORRECTIONS, () =>
      prisma.attendance_entries.findMany({
        // prisma-scan-allow-unbounded: `...page` supplies take:1000 + id cursor.
        where,
        include: {
          attendance_entry_corrections: latestCorrection(where.tenant_id),
        },
        ...page,
      }),
    ),
  );
  // BP-ATTENDANCE-CORRECT-001: the card counts the effective marks.
  return entries.map((entry) => effectiveEntry(entry, entry.organization_id));
}
