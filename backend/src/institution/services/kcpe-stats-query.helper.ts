import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { computeSubjectExtremes } from './kcpe-stats.util';

export async function queryKcpeStats(
  prisma: PrismaService,
  tenantId: string,
  studentId?: string,
) {
  const progressWhere: Prisma.kcpe_student_progressWhereInput = {
    tenant_id: tenantId,
    ...(studentId ? { student_id: studentId } : {}),
  };
  const [totalModules, progress, modulesCompleted] = await Promise.all([
    prisma.kcpe_prep_modules.count({ where: { tenant_id: tenantId } }),
    prisma.kcpe_student_progress.aggregate({
      where: progressWhere,
      _avg: { score: true },
    }),
    prisma.kcpe_student_progress.count({
      where: { ...progressWhere, status: 'completed' },
    }),
  ]);
  const subjectAverages = studentId
    ? await prisma.$queryRaw<{ subject: string; avg_score: number | null }[]>`
        SELECT m.subject AS subject, AVG(p.score) AS avg_score
        FROM kcpe_student_progress p
        JOIN kcpe_prep_modules m ON m.id = p.module_id
        WHERE p.tenant_id = ${tenantId}::uuid
          AND p.student_id = ${studentId}::uuid
          AND p.score IS NOT NULL
        GROUP BY m.subject
      `
    : await prisma.$queryRaw<{ subject: string; avg_score: number | null }[]>`
        SELECT m.subject AS subject, AVG(p.score) AS avg_score
        FROM kcpe_student_progress p
        JOIN kcpe_prep_modules m ON m.id = p.module_id
        WHERE p.tenant_id = ${tenantId}::uuid AND p.score IS NOT NULL
        GROUP BY m.subject
      `;
  const { topSubject, weakestSubject } =
    computeSubjectExtremes(subjectAverages);
  return {
    averageScore: Number(progress._avg.score ?? 0),
    modulesCompleted,
    totalModules,
    topSubject,
    weakestSubject,
  };
}
