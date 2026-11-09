import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  PENDING_MIGRATION,
  requireAppliedSchema,
} from '../common/pending-schema.helper';
import { type AuthorizedAssessmentScope } from './assessment-edit-cas';
import {
  isPrivilegedAssessmentRole,
  type AssessmentCaller,
} from './assessment-ownership';
import {
  APPROVAL_LOCKED_STATUSES,
  normalizeAssessmentStatus,
} from './assessment-status-graph';

export const APPROVED_ASSESSMENT_DELETE_DENIED =
  'Only HOD/exam-officer/admin may delete a verified or released assessment';

/**
 * INV-AUTHZ-023 delete gate. A non-privileged caller may not delete a verified
 * or released assessment, even one with zero grades. Returns the statuses the
 * row lock must re-check (undefined for internal or privileged callers).
 */
export function approvalDeleteGuard(
  status: string | null | undefined,
  caller: AssessmentCaller | undefined,
  effectiveRoles: string[],
): readonly string[] | undefined {
  if (!caller || isPrivilegedAssessmentRole(effectiveRoles)) return undefined;
  if (APPROVAL_LOCKED_STATUSES.includes(normalizeAssessmentStatus(status))) {
    throw new ForbiddenException(APPROVED_ASSESSMENT_DELETE_DENIED);
  }
  return APPROVAL_LOCKED_STATUSES;
}

type GradeCountClient = Pick<Prisma.TransactionClient, 'grades'>;

/**
 * F-003 guard: an assessment must NOT be hard-deleted while it still has any
 * grades attached — the grades→assessments FK is ON DELETE CASCADE, so a
 * delete would silently destroy every grades row for the assessment, INCLUDING
 * verified/locked grades and soft-deleted (tombstoned) history. This counts
 * ALL grades (no `deleted_at` filter on purpose) so tombstones are protected
 * too. Tenant-scoped. Throws BadRequestException if any grade exists.
 */
export async function assertAssessmentHasNoGrades(
  prisma: GradeCountClient,
  assessmentId: string,
  tenantId: string,
): Promise<void> {
  const gradesCount = await prisma.grades.count({
    // Intentionally NO deleted_at filter: tombstoned grade history would also
    // be cascade-erased by a hard delete, so it must block the delete too.
    where: { assessment_id: assessmentId, tenant_id: tenantId },
  });
  if (gradesCount > 0) {
    throw new BadRequestException(
      `Cannot delete assessment with ${gradesCount} grade record(s). ` +
        `Delete or reassign the grades first.`,
    );
  }
}

/** Lock, check every grade (including tombstones), and delete as one unit. */
export async function deleteAssessmentWithoutGrades(
  prisma: PrismaService,
  assessmentId: string,
  tenantId: string,
  notFound: () => Error,
  authorizedScope?: AuthorizedAssessmentScope,
  protectedStatuses?: readonly string[],
) {
  return requireAppliedSchema(
    'Assessment soft-delete',
    PENDING_MIGRATION.ASSESSMENT_SOFT_DELETE,
    () =>
      prisma.$transaction(async (tx) => {
        const locked = await tx.$queryRaw<
          Array<{
            id: string;
            class_section_id: string | null;
            subject_id: string | null;
            status: string | null;
          }>
        >(Prisma.sql`
      SELECT id, class_section_id, subject_id, status FROM public.assessments
      WHERE id = ${assessmentId}::uuid AND tenant_id = ${tenantId}::uuid
        AND deleted_at IS NULL
      FOR UPDATE
    `);
        if (locked.length === 0) throw notFound();
        // Re-check the approval state under the lock: a concurrent verify after
        // the caller's snapshot must still block a non-privileged delete.
        if (
          protectedStatuses?.includes(
            normalizeAssessmentStatus(locked[0].status),
          )
        ) {
          throw new ForbiddenException(APPROVED_ASSESSMENT_DELETE_DENIED);
        }
        if (
          authorizedScope &&
          ((locked[0].class_section_id !== undefined &&
            locked[0].class_section_id !== authorizedScope.class_section_id) ||
            (locked[0].subject_id !== undefined &&
              locked[0].subject_id !== authorizedScope.subject_id))
        ) {
          throw new ConflictException(
            'This assessment was reassigned while it was being deleted. Reload and try again.',
          );
        }

        await assertAssessmentHasNoGrades(tx, assessmentId, tenantId);
        return tx.assessments.updateMany({
          where: {
            id: assessmentId,
            tenant_id: tenantId,
            deleted_at: null,
            ...(authorizedScope ?? {}),
          },
          data: { deleted_at: new Date() },
        });
      }),
  );
}
