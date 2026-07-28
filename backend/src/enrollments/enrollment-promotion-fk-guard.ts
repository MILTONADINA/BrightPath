import { PrismaService } from '../prisma/prisma.service';
import { assertBulkEnrollmentTargetsInTenant } from './enrollment-bulk-fk-guard';

/**
 * Promotion targets (destination section + grade + academic year, R18-05) must
 * belong to the caller's tenant. No client student_id here — the source roster
 * is already tenant-scoped. 404s on a cross-tenant/invalid target.
 */
export function assertPromotionTargetInTenant(
  prisma: PrismaService,
  tenantId: string,
  toClassSectionId: string,
  toGradeLevelId: string,
  academicYearId: string,
) {
  return assertBulkEnrollmentTargetsInTenant(prisma, tenantId, {
    classSectionIds: [toClassSectionId],
    gradeLevelIds: [toGradeLevelId],
    academicYearIds: [academicYearId],
    placements: [
      {
        classSectionId: toClassSectionId,
        gradeLevelId: toGradeLevelId,
        academicYearId,
      },
    ],
  });
}
