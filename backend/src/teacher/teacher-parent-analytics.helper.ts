import { PrismaService } from '../prisma/prisma.service';
import type { TeacherCaller } from './teacher-caller';
import { TeacherClassesService } from './teacher-classes.service';

const PASS_PERCENTAGE = 50;

/** Complete, assignment-scoped class performance for the teacher dashboard. */
export async function loadTeacherAnalyticsPerformance(
  prisma: PrismaService,
  classesService: TeacherClassesService,
  userId: string,
  tenantId: string,
  caller?: TeacherCaller,
) {
  const classes = await classesService.getMyClasses(userId, tenantId, caller);
  if (classes.length === 0) return [];

  const classIds = classes.map((c) => c.class_id);
  // Full-set DB aggregation (NO row cap): percentage, not raw marks, is the
  // canonical comparable measure when assessments have different max marks.
  const gradeScope = {
    deleted_at: null,
    class_section_id: { in: classIds },
    tenant_id: tenantId,
  };
  const [avgAgg, passAgg] = await Promise.all([
    prisma.grades.groupBy({
      by: ['class_section_id', 'subject_id'],
      where: gradeScope,
      _avg: { percentage: true },
      _count: { _all: true },
    }),
    prisma.grades.groupBy({
      by: ['class_section_id', 'subject_id'],
      where: { ...gradeScope, percentage: { gte: PASS_PERCENTAGE } },
      _count: { _all: true },
    }),
  ]);

  const keyOf = (classId: string, subjectId: string) =>
    `${classId}|${subjectId}`;
  const avgByKey = new Map(
    avgAgg.map((row) => [keyOf(row.class_section_id, row.subject_id), row]),
  );
  const passByKey = new Map(
    passAgg.map((row) => [
      keyOf(row.class_section_id, row.subject_id),
      row._count._all,
    ]),
  );

  return classes.map((entry) => {
    const aggregate = avgByKey.get(keyOf(entry.class_id, entry.subject_id));
    const total = aggregate?._count._all ?? 0;
    const passCount =
      passByKey.get(keyOf(entry.class_id, entry.subject_id)) ?? 0;
    return {
      class_id: entry.class_id,
      average_score: total > 0 ? Number(aggregate?._avg.percentage ?? 0) : 0,
      pass_rate: total > 0 ? (passCount / total) * 100 : 0,
    };
  });
}
