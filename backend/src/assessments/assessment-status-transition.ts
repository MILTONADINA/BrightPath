import { ConflictException, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  releaseSchools,
  stampReleasedGradeEvidence,
} from '../grades/grades-assessment-transition.helper';
import {
  assertCallerCanMutateAssessment,
  type AssessmentCaller,
} from './assessment-ownership';
import { resolveAssessmentStatusPatch } from './assessment-status-patch.helper';

/**
 * Status-creation clamp for the assessment CREATE surfaces.
 *
 * `verified` and `released` are the HOD-verified / exam-officer-released
 * TERMINAL states of the role-gated approval chain — they are set ONLY by
 * transitionAssessmentStatus (object-level auth) via verifyAssessmentAsHOD /
 * verifyAssessmentAsExamOfficer / releaseGrades. A plain teacher must not be
 * able to land an assessment directly in one of those states by sending it on
 * the create body, so a create may only START in a non-privileged initial
 * state. `draft` is the default; `published` is the legitimate create-as-open
 * state (it still requires the full draft -> verified -> released chain to
 * reach a terminal state). Anything else is clamped to `draft`.
 */
export const CREATE_ALLOWED_ASSESSMENT_STATUSES = [
  'draft',
  'published',
] as const;

/** Clamp a client-supplied create status to a non-privileged initial state. */
export function clampCreateAssessmentStatus(
  status?: string | null,
): 'draft' | 'published' {
  return status &&
    (CREATE_ALLOWED_ASSESSMENT_STATUSES as readonly string[]).includes(status)
    ? (status as 'draft' | 'published')
    : 'draft';
}

/**
 * Atomic, object-level-authorized assessment status transition.
 *
 * Three controls in one place:
 *  - Object-level auth: a plain teacher may only transition an assessment for a
 *    (class_section, subject) pair they teach; privileged roles bypass (mirrors
 *    the update()/delete() ownership precedent).
 *  - Approval graph (INV-AUTHZ-023): the edge, role gate and HOD binding are
 *    validated before any write (assessment-status-graph.ts).
 *  - TOCTOU: the real write is a compare-and-set keyed on the expected SOURCE
 *    status — a concurrent flip makes count===0 -> 409 (no double-flip).
 */
export async function transitionAssessmentStatus(
  prisma: PrismaService,
  id: string,
  tenantId: string,
  status: string,
  caller?: AssessmentCaller,
) {
  const assessment = await prisma.assessments.findFirst({
    where: { id, tenant_id: tenantId },
  });
  if (!assessment)
    throw new NotFoundException(`Assessment with ID ${id} not found`);

  // Object-level auth: bind a plain teacher to the assessments they teach.
  const effectiveRoles = await assertCallerCanMutateAssessment(
    prisma,
    assessment,
    tenantId,
    caller,
  );

  const data = await resolveAssessmentStatusPatch(prisma, {
    id,
    tenantId,
    currentStatus: assessment.status,
    status,
    caller,
    effectiveRoles,
  });
  // Atomic compare-and-set on the expected SOURCE status. A concurrent request
  // that already flipped the row between our read and write makes count===0.
  // A release stamps the grade rows' release evidence in the SAME transaction
  // (INV-AUTHZ-023), exactly as the named release path does; a rejected CAS
  // stamps nothing.
  const schools =
    data.status === 'released'
      ? await releaseSchools(prisma, tenantId, caller?.userId)
      : undefined;
  const claimed = await prisma.$transaction(async (tx) => {
    const result = await tx.assessments.updateMany({
      where: {
        id,
        tenant_id: tenantId,
        status: assessment.status ?? null,
        class_section_id: assessment.class_section_id,
        subject_id: assessment.subject_id,
      },
      data,
    });
    if (result.count > 0 && data.status === 'released') {
      await stampReleasedGradeEvidence(tx, {
        assessmentId: id,
        tenantId,
        releasedBy: caller?.userId,
        now: data.updated_at,
        schools,
      });
    }
    return result;
  });
  if (claimed.count === 0) {
    throw new ConflictException(
      'Assessment status changed concurrently; please retry',
    );
  }
  return prisma.assessments.findFirst({ where: { id, tenant_id: tenantId } });
}
