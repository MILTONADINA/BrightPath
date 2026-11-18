import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { type ActorOrganizationScope } from '../../common/organization-scope.helper';
import { studentSchoolScopeWhere } from './secondary-career-scope.helper';
import { computeSubjectExtremes } from './kcpe-stats.util';

/** SEC-F8-SIB raw-SQL school predicate for kcpe_student_progress aliased `p`. */
function progressScopeSql(scope: ActorOrganizationScope): Prisma.Sql {
  if (scope.tenantWide) return Prisma.empty;
  if (scope.organizationIds.length === 0) return Prisma.sql`AND FALSE`;
  return Prisma.sql`AND EXISTS (
    SELECT 1 FROM students s
    WHERE s.id = p.student_id
      AND s.organization_id IN (${Prisma.join(
        scope.organizationIds.map((id) => Prisma.sql`${id}::uuid`),
      )})
  )`;
}

/**
 * KCPE dashboard figures. `scope` is required (SEC-F8-SIB, ADR-006): the
 * progress aggregates cover only learners of the caller's schools.
 */
export async function queryKcpeStats(
  prisma: PrismaService,
  tenantId: string,
  scope: ActorOrganizationScope,
  studentId?: string,
) {
  const progressWhere: Prisma.kcpe_student_progressWhereInput = {
    ...studentSchoolScopeWhere(tenantId, scope),
    ...(studentId ? { student_id: studentId } : {}),
  };
  const scopeSql = progressScopeSql(scope);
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
          ${scopeSql}
        GROUP BY m.subject
      `
    : await prisma.$queryRaw<{ subject: string; avg_score: number | null }[]>`
        SELECT m.subject AS subject, AVG(p.score) AS avg_score
        FROM kcpe_student_progress p
        JOIN kcpe_prep_modules m ON m.id = p.module_id
        WHERE p.tenant_id = ${tenantId}::uuid AND p.score IS NOT NULL
          ${scopeSql}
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
