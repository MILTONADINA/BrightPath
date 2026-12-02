import { NotFoundException } from '@nestjs/common';
import { assertAcademicYearOpen } from '../enrolment-create/enrolment-period.helper';
import type { PrismaService } from '../prisma/prisma.service';
import type { EnrolmentTx } from '../enrolment-create/enrolment-create-helper';
import {
  assertPublishedPrerequisitePolicy,
  learnerStatusPermitsMembership,
} from '../enrolment-create/enrolment-prerequisite-policy.helper';
import type { PromotionResult } from './enrollment-promotion-partition';

/**
 * Per-item error for a promotion candidate refused by the prerequisite policy.
 * Same code as the single and learner-batch enrolment refusal.
 */
export const PROMOTION_PREREQUISITE_REFUSED_ERROR =
  'ENROLMENT_PREREQUISITE_NOT_AUTHORIZED';

/**
 * PROFILE-R2 item 3b: the promotion path creates student_enrollments rows, so
 * it reads the same policy v1 gate as single and batch enrolment
 * (enrolment-prerequisite-policy.helper.ts; no second policy). Call inside the
 * transaction BEFORE the enrolled->completed claim, so a refused candidate's
 * source row is never completed.
 *
 * Throws the policy-not-configured refusal for the whole request. Otherwise
 * returns the candidate student ids whose learner (this tenant, this school,
 * not deleted) holds a status that permits a membership.
 */
export async function permittedPromotionStudentIds(
  tx: EnrolmentTx,
  tenantId: string,
  organizationId: string,
  studentIds: string[],
  academicYearId: string,
): Promise<Set<string>> {
  await assertPublishedPrerequisitePolicy(tx, tenantId, organizationId);
  await assertAcademicYearOpen(tx, tenantId, organizationId, academicYearId);
  const unique = [...new Set(studentIds)];
  if (unique.length === 0) return new Set();
  const learners = await tx.students.findMany({
    where: {
      id: { in: unique },
      tenant_id: tenantId,
      organization_id: organizationId,
      deleted_at: null,
    },
    select: { id: true, current_status: true },
    take: unique.length,
  });
  return new Set(
    learners
      .filter((l) => learnerStatusPermitsMembership(l.current_status))
      .map((l) => l.id),
  );
}

/** Per-item envelope for candidates the status gate refused (batch path). */
export function prerequisiteRefusedResults(
  refused: { id: string }[],
): PromotionResult[] {
  return refused.map((e) => ({
    enrollmentId: e.id,
    success: false,
    error: PROMOTION_PREREQUISITE_REFUSED_ERROR,
  }));
}

/**
 * The school of a promotion target section (classes.organization_id), used by
 * promote() where the request carries no school. Fails closed when absent.
 */
export async function promotionTargetSchoolId(
  prisma: PrismaService,
  tenantId: string,
  toClassSectionId: string,
): Promise<string> {
  const section = await prisma.class_sections.findFirst({
    where: { id: toClassSectionId, tenant_id: tenantId },
    select: { classes: { select: { organization_id: true } } },
  });
  const organizationId = section?.classes?.organization_id;
  if (!organizationId) {
    throw new NotFoundException('Target class section not found');
  }
  return organizationId;
}
