import { PrismaService } from '../prisma/prisma.service';
import type { AssessmentCoverageRow } from './grades-academic-reports.service';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';

/**
 * Full-set per-subject assessment coverage.
 *
 * Uses DB-side `groupBy` over the ENTIRE tenant set (no sampling cap) so that
 * tenants with more than a few thousand assessments are counted correctly.
 * `total_assessments` comes from a `groupBy(subject_id)` count; `graded_count`
 * is derived by re-grouping the same full set restricted to the assessment ids
 * that carry at least one grade (from the full-set `grades.groupBy`). Subject
 * display names are hydrated from the distinct subject ids of the grouped set.
 */
export async function buildAssessmentCoverage(
  prisma: PrismaService,
  tenantId: string,
  classId?: string,
  organizationScope?: ActorOrganizationScope,
): Promise<AssessmentCoverageRow[]> {
  const where = {
    tenant_id: tenantId,
    subject_id: { not: null },
    ...(classId ? { class_section_id: classId } : {}),
    ...(organizationScope && !organizationScope.tenantWide
      ? {
          class_sections: {
            is: {
              tenant_id: tenantId,
              organization_id: { in: organizationScope.organizationIds },
            },
          },
        }
      : {}),
  };
  const totalGroups = await prisma.assessments.groupBy({
    by: ['subject_id'],
    where,
    _count: true,
  });
  if (!totalGroups.length) return [];
  // Full set of assessment ids that carry at least one (non-deleted) grade.
  const gradedGroups = await prisma.grades.groupBy({
    by: ['assessment_id'],
    where: { deleted_at: null, tenant_id: tenantId },
  });
  const gradedIds = gradedGroups
    .map((g) => g.assessment_id)
    .filter((id): id is string => id != null);
  // Per-subject count of assessments that have a grade — over the full set.
  const gradedGroupsBySubject = gradedIds.length
    ? await prisma.assessments.groupBy({
        by: ['subject_id'],
        where: { ...where, id: { in: gradedIds } },
        _count: true,
      })
    : [];
  const gradedCountBySubject = new Map<string, number>();
  for (const g of gradedGroupsBySubject) {
    if (g.subject_id) gradedCountBySubject.set(g.subject_id, g._count);
  }
  const subjectIds = totalGroups
    .map((g) => g.subject_id)
    .filter((id): id is string => id != null);
  const subjects = await prisma.subjects.findMany({
    // prisma-scan-allow-unbounded: bounded by the in:subjectIds set (the distinct
    // subject ids of the grouped assessment set — a handful per tenant)
    where: { tenant_id: tenantId, id: { in: subjectIds } },
    select: { id: true, name: true },
  });
  const nameById = new Map(subjects.map((s) => [s.id, s.name]));
  const rows: AssessmentCoverageRow[] = [];
  for (const g of totalGroups) {
    if (g.subject_id == null) continue;
    const total = g._count;
    const graded = gradedCountBySubject.get(g.subject_id) ?? 0;
    rows.push({
      subject_id: g.subject_id,
      subject_name: nameById.get(g.subject_id) ?? 'Subject',
      total_assessments: total,
      graded_count: graded,
      coverage_rate: total ? Math.round((graded / total) * 100) : 0,
    });
  }
  return rows;
}
