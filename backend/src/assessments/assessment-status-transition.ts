import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  assertCallerCanMutateAssessment,
  isPrivilegedAssessmentRole,
  type AssessmentCaller,
} from './assessment-ownership';
import { assertHodDepartmentAuthority } from '../grades/hod-department-guard';

/**
 * Privilege-escalation / mass-assignment guard for the assessment CREATE
 * surfaces.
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
 * Two controls in one place:
 *  - Object-level auth: a plain teacher may only transition an assessment for a
 *    (class_section, subject) pair they teach; privileged roles bypass (mirrors
 *    the update()/delete() ownership precedent).
 *  - TOCTOU: the state-machine validity check is read from a snapshot for a
 *    friendly 400, but the real write is a compare-and-set keyed on the expected
 *    SOURCE status — a concurrent flip makes count===0 -> 409 (no double-flip).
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
  await assertCallerCanMutateAssessment(prisma, assessment, tenantId, caller);

  // Role gate: `verified`/`released` are the HOD-verify / exam-officer-release
  // terminal states of the approval chain. A non-privileged teacher who teaches
  // the class would otherwise pass the ownership check and walk a `published`
  // assessment through published->verified->released, self-certifying the whole
  // chain. These states may be set ONLY via the role-gated named transitions
  // (verifyAssessmentAsHOD / verifyAssessmentAsExamOfficer / releaseGrades), so
  // deny the generic transition to them for any non-privileged caller.
  if (
    caller &&
    !isPrivilegedAssessmentRole(caller.roles) &&
    (status === 'verified' || status === 'released')
  ) {
    throw new ForbiddenException(
      'Only HOD/exam-officer/admin may verify or release an assessment; use the approval workflow',
    );
  }

  // R75 follow-up: the named /grades verify-hod/reject transitions dept-bind a
  // plain HOD, but `hod` is also in PRIVILEGED_ASSESSMENT_ROLES, so this
  // generic transition was an open side door — a Science HOD could PATCH a
  // History assessment straight to verified/released. Apply the same
  // department binding here (internally a no-op for privileged/non-HOD
  // callers; the unmapped-subject allow stays silent on this path — the named
  // transitions are the audited surface).
  if (caller && (status === 'verified' || status === 'released')) {
    await assertHodDepartmentAuthority(prisma, {
      userId: caller.userId,
      tenantId,
      assessmentId: id,
      roles: caller.roles,
    });
  }

  // Snapshot-based state-machine guard (friendly 400 message only).
  const current = assessment.status ?? 'draft';
  if (current !== status) {
    const terminal = current === 'released';
    const skipsPublish =
      current === 'draft' && (status === 'verified' || status === 'released');
    if (terminal || skipsPublish) {
      throw new BadRequestException(
        `Invalid assessment status transition: ${current} → ${status}`,
      );
    }
  }

  const data: Prisma.assessmentsUpdateInput = {
    status,
    updated_at: new Date(),
    // Keep the is_published flag in lock-step with status (workflowList surfaces
    // it): publishing left the badge stuck on 'Draft' because it was never set.
    // False on a published→draft unpublish.
    is_published:
      status === 'published' || status === 'verified' || status === 'released',
  };
  // R66: 'submitted' must also write workflow_status (was only verified/released),
  // else it kept workflow_status='draft' and workflowStats bucketed the awaiting-
  // review assessment as 'pending' instead of 'inReview' on the HOD dashboard.
  if (
    status === 'verified' ||
    status === 'released' ||
    status === 'submitted'
  ) {
    data.workflow_status = status;
  }

  // Atomic compare-and-set on the expected SOURCE status. A concurrent request
  // that already flipped the row between our read and write makes count===0.
  const claimed = await prisma.assessments.updateMany({
    where: { id, tenant_id: tenantId, status: current },
    data,
  });
  if (claimed.count === 0) {
    throw new ConflictException(
      'Assessment status changed concurrently; please retry',
    );
  }
  return prisma.assessments.findFirst({ where: { id, tenant_id: tenantId } });
}
