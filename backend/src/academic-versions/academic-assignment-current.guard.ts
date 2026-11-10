import type { Prisma } from '@prisma/client';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { PrismaService } from '../prisma/prisma.service';
import { toDbDate } from './academic-version-common.helper';

type Db = PrismaService | Prisma.TransactionClient;

export interface CurrentAssignmentQuery {
  tenantId: string;
  organizationId: string;
  staffId: string;
  /** Any version of the cohort the dependent write targets. */
  cohortVersionId: string;
  subjectCode: string;
  /** The school-local calendar day the dependent write applies to. */
  onDay: string;
}

/**
 * Dependent-write revalidation (BP-ACADEMIC-ASSIGNMENT-001, FR-001, FR-002,
 * BP-BLUEPRINT-0178-R01). A grade save or attendance commit by a staff member must
 * hold a published assignment for the same subject and cohort identity whose
 * effective range covers the day, read in the caller's transaction. A removed,
 * expired or superseded-away assignment denies the write even when role and tenant
 * still match; prior work, attributed to the version it was done under, is not
 * touched. Callers run this inside the write's own transaction so the check and the
 * write see one snapshot.
 */
export async function assertCurrentAcademicAssignment(
  db: Db,
  query: CurrentAssignmentQuery,
): Promise<{ assignment_version_id: string }> {
  const cohort = await db.academic_cohort_versions.findFirst({
    where: {
      id: query.cohortVersionId,
      tenant_id: query.tenantId,
      organization_id: query.organizationId,
    },
    select: { cohort_key: true },
  });
  const day = toDbDate(query.onDay);
  const assignment = cohort
    ? await db.academic_assignment_versions.findFirst({
        where: {
          tenant_id: query.tenantId,
          organization_id: query.organizationId,
          staff_id: query.staffId,
          subject_code: query.subjectCode,
          status: 'published',
          effective_from: { lte: day },
          OR: [{ effective_to: null }, { effective_to: { gte: day } }],
          cohort_version_id: {
            in: (
              await db.academic_cohort_versions.findMany({
                where: {
                  tenant_id: query.tenantId,
                  organization_id: query.organizationId,
                  cohort_key: cohort.cohort_key,
                },
                select: { id: true },
                take: 1000,
              })
            ).map((v) => v.id),
          },
        },
        select: { id: true },
      })
    : null;
  if (!assignment) {
    throw new DomainException(
      ErrorCode.ACADEMIC_ASSIGNMENT_NOT_CURRENT,
      'You hold no current assignment for this subject and cohort on this day.',
    );
  }
  return { assignment_version_id: assignment.id };
}
