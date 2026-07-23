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

// Assessment status-transition workflow (extracted from GradesAssessmentsService
// for Q-10). Each method is a status change gated by the assessment existing
// under the same tenant; role verbs move it draft → verified → released.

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
      // assessment-status-transition.ts) — workflowStats groups by
      // workflow_status, so leaving it 'draft' strands a verified assessment.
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
    // they teach; the @Roles gate alone lets ANY teacher flip ANY status.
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
    // R76: generic status twin of assessment-status-transition.ts — a plain HOD
    // reaching verified/released here must be dept-bound too (else bypassable).
    if (caller && (status === 'verified' || status === 'released')) {
      await assertHodAuthorityAudited(this.prisma, this.audit, {
        userId: caller.userId,
        tenantId,
        assessmentId: id,
        roles: caller.roles,
        action: `status-${status}`,
      });
    }
    // State-machine guard (parity with assessment-status-transition.ts): reject
    // terminal moves + draft→verified/released skips (teacher can't self-release).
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
    // R75: dept-bind the HOD (blanket @Roles let a Science HOD verify History).
    await this.assertHodAuthority(id, userId, tenantId, roles, 'verify-hod');
    // Approve → verified, reject → draft. Portal only shows verify for
    // status='submitted', so the transition source is ['submitted'].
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
    return this.transition(id, tenantId, ['verified'], 'released'); // verified→released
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
    return this.transition(id, tenantId, ['verified'], 'draft'); // → draft
  }
}
