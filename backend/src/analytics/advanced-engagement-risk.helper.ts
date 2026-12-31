import {
  correctedMarkShifts,
  effectiveGroups,
} from '../attendance/attendance-effective-mark.helper';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AtRiskStudent, computeAtRiskStudents } from './engagement-risk.util';
import { ActorOrganizationScope } from '../common/organization-scope.helper';
import { analyticsOrganizationWhere } from './analytics-access-scope.helper';

/** One scanned student — exactly the columns the risk scorer needs. */
interface ScannedStudent {
  id: string;
  admission_number: string | null;
  profiles: { full_name: string | null } | null;
}

/**
 * How many students are scored per scan page. Every page is a bounded,
 * keyset-paginated `findMany` (CLAUDE.md rule: paginate or aggregate DB-side —
 * never an unbounded read), and each page's grade/attendance figures are
 * aggregated DB-side with `groupBy` over that page's FULL row set.
 */
export const AT_RISK_SCAN_PAGE_SIZE = 500;

/**
 * How many at-risk students are RETURNED. The cap now lives on the OUTPUT
 * (the worst N students by risk score), not on the INPUT (which students get
 * scored at all).
 */
export const AT_RISK_RESULT_LIMIT = 100;

/**
 * A returned at-risk row plus the truncation disclosure. `totalAtRisk` is the
 * count of EVERY at-risk student in the tenant (not just the returned page), so
 * a UI can never present a truncated list as the complete picture.
 */
export interface AtRiskStudentRow extends AtRiskStudent {
  totalAtRisk: number;
  limit: number;
}

/**
 * Scores the tenant's ENTIRE active student population for academic/attendance
 * risk and returns the worst `limit` students, ranked by risk score.
 *
 * The previous implementation read one arbitrary `take: 100` page of students
 * (no orderBy) and scored only those: in a 900-student school ~800 students
 * were never scored at all, a student at 40% attendance was silently never
 * flagged, and the returned set changed between refreshes because the page was
 * unordered. Raising or removing the cap is not an option either — an unbounded
 * `findMany` is a hard rule violation.
 *
 * So the scan walks the whole population in deterministic, bounded keyset pages
 * (`id > cursor ORDER BY id ASC` — immune to concurrent inserts/deletes, unlike
 * offset paging), aggregates each page's grades/attendance DB-side grouped by
 * student_id, scores every student through the single authoritative
 * `computeAtRiskStudents` util, and keeps only the top `limit` by risk score.
 * Memory is bounded by `limit`, not by tenant size.
 *
 * Every query is explicitly scoped by tenant_id: the backend Prisma client
 * connects as service_role and BYPASSES RLS, so these WHERE clauses are the
 * only tenant isolation on this path.
 */
export async function scanAtRiskStudents(
  prisma: PrismaService,
  tenantId: string,
  limit: number = AT_RISK_RESULT_LIMIT,
  pageSize: number = AT_RISK_SCAN_PAGE_SIZE,
  organizationScope?: ActorOrganizationScope,
): Promise<AtRiskStudentRow[]> {
  let cursor: string | null = null;
  let totalAtRisk = 0;
  let top: AtRiskStudent[] = [];

  // INV-TRUTH-004: exhaust the stable cursor until the database returns a
  // short page. The former 500-page backstop returned `totalAtRisk` as an
  // authoritative total after silently abandoning later students; a server
  // log was not a completeness signal to the caller.
  // R121-20 / INV-TRUTH-006: this scan streams each page into database
  // aggregates and retains only scalar totals plus the bounded top `limit`.
  for (;;) {
    const where: Prisma.studentsWhereInput = {
      tenant_id: tenantId,
      deleted_at: null,
      current_status: 'active',
      ...(organizationScope
        ? analyticsOrganizationWhere(organizationScope)
        : {}),
    };
    if (cursor) where.id = { gt: cursor };

    const students: ScannedStudent[] = await prisma.students.findMany({
      where,
      select: {
        id: true,
        admission_number: true,
        profiles: { select: { full_name: true } },
      },
      orderBy: { id: 'asc' },
      take: pageSize,
    });

    if (students.length === 0) break;

    const studentIds = students.map((s) => s.id);

    // Per-student aggregates over each student's FULL grade/attendance history
    // (no row cap on the aggregate itself) — groupBy computes them in the DB.
    const marked = { tenant_id: tenantId, student_id: { in: studentIds } };
    const [gradeAgg, storedAttendance, shifts] = await Promise.all([
      prisma.grades.groupBy({
        by: ['student_id'],
        where: {
          tenant_id: tenantId,
          deleted_at: null,
          student_id: { in: studentIds },
        },
        // `percentage` is generated per grade from marks/max_marks. Averaging
        // raw marks would compare unlike 20-, 50-, and 100-mark scales.
        _avg: { percentage: true },
      }),
      prisma.attendance_entries.groupBy({
        by: ['student_id', 'status'],
        where: marked,
        _count: { _all: true },
      }),
      correctedMarkShifts(prisma, tenantId, marked),
    ]);
    const attendanceAgg = effectiveGroups(
      storedAttendance.map((row) => ({
        student_id: row.student_id,
        status: row.status,
        marks: row._count._all,
      })),
      shifts,
    ).map((group) => ({
      student_id: group.student_id as string,
      status: group.status,
      _count: { _all: group.marks },
    }));

    const normalizedGradeAgg = gradeAgg.map((row) => ({
      student_id: row.student_id,
      _avg: { marks_obtained: row._avg.percentage },
    }));
    const flagged = computeAtRiskStudents(
      students,
      normalizedGradeAgg,
      attendanceAgg,
    );
    totalAtRisk += flagged.length;

    // Keep only the worst `limit` seen so far — the working set never grows
    // with tenant size, and the survivors are the genuinely highest-risk rows.
    top = top
      .concat(flagged)
      .sort((a, b) => b.riskScore - a.riskScore)
      .slice(0, limit);

    if (students.length < pageSize) break;
    cursor = students[students.length - 1].id;
  }

  return top.map((student) => ({ ...student, totalAtRisk, limit }));
}
