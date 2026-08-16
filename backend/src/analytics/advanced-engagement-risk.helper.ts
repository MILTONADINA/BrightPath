import { Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AtRiskStudent, computeAtRiskStudents } from './engagement-risk.util';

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

/** Runaway backstop for the keyset scan — see scanAtRiskStudents. */
export const AT_RISK_MAX_SCAN_PAGES = 500;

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
): Promise<AtRiskStudentRow[]> {
  let cursor: string | null = null;
  let totalAtRisk = 0;
  let top: AtRiskStudent[] = [];

  // Runaway backstop, NOT a product cap. The scan costs 2 aggregate queries per
  // page, so a 20k-student tenant is ~80 round trips on one dashboard request.
  // AT_RISK_MAX_SCAN_PAGES bounds that at a level far above any real tenant
  // (500 x 500 = 250,000 active students); hitting it means either an
  // implausible tenant or a paging bug, so it is logged loudly rather than
  // silently truncating — a silent stop here would reintroduce exactly the
  // "list looks complete but isn't" failure this fix exists to remove.
  for (let page = 0; ; page++) {
    if (page >= AT_RISK_MAX_SCAN_PAGES) {
      new Logger('AtRiskScan').error(
        `at-risk scan hit the ${AT_RISK_MAX_SCAN_PAGES}-page ceiling for tenant ${tenantId} ` +
          `(> ${AT_RISK_MAX_SCAN_PAGES * pageSize} active students scanned); results are TRUNCATED`,
      );
      break;
    }
    const where: Prisma.studentsWhereInput = {
      tenant_id: tenantId,
      deleted_at: null,
      current_status: 'active',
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
    const [gradeAgg, attendanceAgg] = await Promise.all([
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
        where: { tenant_id: tenantId, student_id: { in: studentIds } },
        _count: { _all: true },
      }),
    ]);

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
