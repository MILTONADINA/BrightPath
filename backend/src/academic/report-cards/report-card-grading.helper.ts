import { PrismaService } from '../../prisma/prisma.service';
import {
  calculateLetterGrade,
  loadGradeRanges,
} from '../../grades/grades-scale.helper';

export type ReportCardGradeResolver = (percentage: number) => string;

/**
 * Load one tenant-specific resolver per report operation. Without this, the
 * report PDF labels an 85 as B even when that tenant configured A from 80.
 */
export async function loadReportCardGradeResolver(
  prisma: PrismaService,
  tenantId: string,
): Promise<ReportCardGradeResolver> {
  const gradeRanges = await loadGradeRanges(prisma, tenantId);
  return (percentage) => calculateLetterGrade(percentage, gradeRanges);
}
