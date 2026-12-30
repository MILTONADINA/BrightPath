import { PrismaService } from '../../prisma/prisma.service';
import {
  calculateLetterGrade,
  loadGradeRanges,
  loadGradeRangesByOrganization,
} from '../../grades/grades-scale.helper';

export type ReportCardGradeResolver = (percentage: number) => string;

/**
 * Load one tenant-specific resolver per report operation. Without this, the
 * report PDF labels an 85 as B even when that tenant configured A from 80.
 * The card is lettered by its learner's school scale (ADR-006,
 * CTO-GRADE-SCALE-SCOPE-001): `organizationId` is that learner's school.
 */
export async function loadReportCardGradeResolver(
  prisma: PrismaService,
  tenantId: string,
  organizationId: string | null,
): Promise<ReportCardGradeResolver> {
  const gradeRanges = await loadGradeRanges(prisma, tenantId, organizationId);
  return (percentage) => calculateLetterGrade(percentage, gradeRanges);
}

/**
 * The bulk variant: one scale per learner school of the roster. The returned
 * function picks the resolver for a learner's school.
 */
export async function loadReportCardGradeResolvers(
  prisma: PrismaService,
  tenantId: string,
  roster: ReadonlyArray<{
    students?: { organization_id: string | null } | null;
  }>,
): Promise<(organizationId: string | null) => ReportCardGradeResolver> {
  const scales = await loadGradeRangesByOrganization(
    prisma,
    tenantId,
    roster.map((row) => row.students?.organization_id ?? null),
  );
  return (organizationId) => {
    const gradeRanges = scales.get(organizationId) ?? null;
    return (percentage) => calculateLetterGrade(percentage, gradeRanges);
  };
}
