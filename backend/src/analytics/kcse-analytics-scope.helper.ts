import { PrismaService } from '../prisma/prisma.service';
import {
  type AnalyticsAccessContext,
  analyticsOrganizationWhere,
} from './analytics-access-scope.helper';

export type KcseRow = {
  student_id: string | null;
  subject_id: string | null;
  mean_score: { toNumber(): number } | null;
  grade: string | null;
  points: number | null;
  stream: string | null;
};

/** Load one complete KCSE cohort, then retain only students in caller scope. */
export async function scopedKcseRows(
  prisma: PrismaService,
  tenantId: string,
  year: number,
  context?: AnalyticsAccessContext,
): Promise<KcseRow[]> {
  const rows = await prisma.kcse_results.findMany({
    // prisma-scan-allow-unbounded: full-cohort aggregation — means, grade
    // distribution and stream stats are only correct over every result row.
    where: { tenant_id: tenantId, year },
    select: {
      student_id: true,
      subject_id: true,
      mean_score: true,
      grade: true,
      points: true,
      stream: true,
    },
  });
  if (!context || context.organizationScope.tenantWide) {
    return rows;
  }
  const studentIds = [
    ...new Set(
      rows
        .map((row) => row.student_id)
        .filter((id): id is string => id !== null),
    ),
  ];
  if (studentIds.length === 0) return [];
  const allowed = await prisma.students.findMany({
    // Bounded by the already-materialized year's distinct student IDs.
    where: {
      tenant_id: tenantId,
      id: { in: studentIds },
      deleted_at: null,
      ...analyticsOrganizationWhere(context.organizationScope),
    },
    select: { id: true },
    take: studentIds.length,
  });
  const allowedIds = new Set(allowed.map((student) => student.id));
  return rows.filter(
    (row) => row.student_id !== null && allowedIds.has(row.student_id),
  );
}
