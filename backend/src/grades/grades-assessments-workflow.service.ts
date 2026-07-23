import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  assertCallerCanMutateAssessment,
  isPrivilegedAssessmentRole,
  type AssessmentCaller,
} from '../assessments/assessment-ownership';
import { assertHodAuthorityAudited } from './hod-department-guard';

// Assessment status-transition workflow extracted from
// GradesAssessmentsService for Q-10. Each method is a status change
// gated by the assessment existing under the same tenant. Verbs that
// belong to a role (hod, exam officer) move it through the
// draft → verified → released chain; rejectAssessment / releaseGrades
// are the explicit named transitions. Self-contained: only Prisma.

@Injectable()
export class GradesAssessmentsWorkflowService {
  constructor(
    private prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  private async ensureExists(id: string, tenantId: string) {
    const found = await this.prisma.assessments.findFirst({
      where: { id, tenant_id: tenantId },
    });
    if (!found)
      throw new DomainException(
        ErrorCode.RESOURCE_NOT_FOUND,
        `Assessment ${id} not found`,
        { assessmentId: id },
      );
    return found;
  }

  /**
   * Atomic compare-and-set: flip the assessment to `to` only if it is still in
   * one of the expected source states `from`. A concurrent transition (between
   * ensureExists and this write) makes count===0 -> 409 (no double-flip).
   */
  private async transition(
    id: string,
    tenantId: string,
    from: string[],
    to: string,
  ) {
    const claimed = await this.prisma.assessments.updateMany({
      where: { id, tenant_id: tenantId, status: { in: from } },
      // Mirror workflow_status + is_published in lock-step with status (twin:
      // assessment-status-transition.ts / publishByAssessments). workflowStats
      // groups by workflow_status only, so a verified/released assessment whose
      // workflow_status stayed 'draft' never advanced out of the pending bucket.
      data: {
        status: to,
        workflow_status: to,
        is_published:
          to === 'published' || to === 'verified' || to === 'released',
        updated_at: new Date(),
      },
    });
    if (claimed.count === 0) {
      throw new ConflictException(
        'Assessment status changed concurrently; please retry',
      );
    }
    return this.prisma.assessments.findFirst({
      where: { id, tenant_id: tenantId },
    });
  }

  async updateAssessmentStatus(
    id: string,
    tenantId: string,
    status: string,
    caller?: AssessmentCaller,
  ) {
    const current = await this.ensureExists(id, tenantId);
    // Object-level auth (R88 parity): bind a plain teacher to the assessments
    // they teach; privileged roles bypass. The @Roles gate alone lets ANY
    // teacher flip ANY tenant assessment's status — this closes that hole.
    await assertCallerCanMutateAssessment(
      this.prisma,
      current,
      tenantId,
      caller,
    );
    // Role gate (parity with assessment-status-transition.ts): verified/released
    // are reachable ONLY through the HOD-verify / exam-officer-release named
    // transitions. Deny the generic status flip to them for any non-privileged
    // caller so a teacher can't self-certify published->verified->released.
    if (
      caller &&
      !isPrivilegedAssessmentRole(caller.roles) &&
      (status === 'verified' || status === 'released')
    ) {
      throw new ForbiddenException(
        'Only HOD/exam-officer/admin may verify or release an assessment; use the approval workflow',
      );
    }
    // State-machine guard (parity with assessment-status-transition.ts): the
    // verified/released terminal states are reachable ONLY via the HOD-verify →
    // exam-officer-release chain. Reject terminal moves + the draft→verified /
    // draft→released privileged skips so a teacher can't self-release grades.
    const currentStatus = current.status ?? 'draft';
    const terminal = currentStatus === 'released';
    const skipsPublish =
      currentStatus === 'draft' &&
      (status === 'verified' || status === 'released');
    if (currentStatus !== status && (terminal || skipsPublish)) {
      throw new BadRequestException(
        `Invalid assessment status transition: ${currentStatus} → ${status}`,
      );
    }
    return this.transition(id, tenantId, [currentStatus], status);
  }

  async verifyAssessmentAsHOD(
    id: string,
    approved: boolean,
    _notes: string,
    userId: string,
    tenantId: string,
    roles?: string[],
  ) {
    await this.ensureExists(id, tenantId);
    // R75: dept-bind the HOD (blanket @Roles let a Science HOD verify History);
    // derived via subject->staff assignments->staff_departments, see the guard.
    await this.assertHodAuthority(id, userId, tenantId, roles, 'verify-hod');
    // HOD verification acts on a teacher-submitted assessment: approve ->
    // verified, reject -> bounces back to draft for the teacher. The portal only
    // shows the HOD-verify button for status='submitted' (GradeVerificationPage),
    // so transitioning from ['draft'] made every HOD verify 409.
    return this.transition(
      id,
      tenantId,
      ['submitted'],
      approved ? 'verified' : 'draft',
    );
  }

  /** R75 shared dept-authority gate for the HOD-facing named transitions. */
  private assertHodAuthority(
    id: string,
    userId: string,
    tenantId: string,
    roles: string[] | undefined,
    action: string,
  ) {
    return assertHodAuthorityAudited(this.prisma, this.audit, {
      userId,
      tenantId,
      assessmentId: id,
      roles,
      action,
    });
  }

  async verifyAssessmentAsExamOfficer(
    id: string,
    approved: boolean,
    _notes: string,
    _userId: string,
    tenantId: string,
  ) {
    await this.ensureExists(id, tenantId);
    if (!approved) return null;
    // Exam-officer release acts on an HOD-verified assessment: verified -> released.
    return this.transition(id, tenantId, ['verified'], 'released');
  }

  async releaseGrades(id: string, tenantId: string) {
    await this.ensureExists(id, tenantId);
    return this.transition(id, tenantId, ['verified'], 'released');
  }

  async rejectAssessment(
    id: string,
    _reason: string,
    tenantId: string,
    userId?: string,
    roles?: string[],
  ) {
    await this.ensureExists(id, tenantId);
    // R75: same dept binding as verify-hod — reject is HOD-reachable too.
    if (userId) {
      await this.assertHodAuthority(id, userId, tenantId, roles, 'reject');
    }
    // Reject bounces a verified assessment back to draft.
    return this.transition(id, tenantId, ['verified'], 'draft');
  }
}
